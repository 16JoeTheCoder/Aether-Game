// build_wave1_aegis.mjs — deterministic generator for Wave 1 Lane W1-L (lair_aegis, boss AEGIS_TITAN).
// Builds: lair_aegis_statue, lair_aegis_shield_rack, trophy_aegis_shield.
// Authored LOD0 + authored LOD1 per asset, packed via lod.mjs (-noq -kn -km -si 1.0).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');            // assets/tools/generated-pipeline
const REPO = path.resolve(PIPE, '../../..');         // repo root
const FOLDER = 'lair_aegis';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// ---------------------------------------------------------------------------
// Palette — weathered bronze / aged brass / teal-gray / stone / linen / moss
// (all sRGB hex, saturation <= 0.62, no channel below 0x22, max <= 0xF2)
// ---------------------------------------------------------------------------
const C = {
  bronze: '#B68B46',
  bronzeLight: '#C69E5E',
  bronzeMid: '#A27B40',
  bronzeDark: '#7C5B32',
  bronzeDeep: '#614A2C',
  brass: '#B68B46',
  brassLight: '#C7A263',
  brassDark: '#8C6A38',
  patina: '#8E9A72',
  verdigris: '#63867B',
  verdigrisLight: '#7C9C90',
  tealGray: '#395463',
  tealGrayDark: '#2C414E',
  tealGrayLight: '#4C6C7C',
  stone: '#8A8172',
  stoneLight: '#A39A8B',
  stoneDark: '#6E675C',
  stoneDeep: '#5A544B',
  linen: '#D9C9A8',
  linenDark: '#BCAE8E',
  moss: '#5D744A',
  mossDark: '#495C3A',
  mossLight: '#6E8558',
  accent: '#4FC2B3',       // ring teal kept <= 0.62 sat
  accentDark: '#3D9E92',
  timber: '#6B4A32',
  timberDark: '#523827',
  timberLight: '#7E5A3E',
  iron: '#434B52',
  ironDark: '#363D44',
  ironLight: '#58646E',
};

const ringRect = (dr, dy) => [[-dr, -dy], [dr, -dy], [dr, dy], [-dr, dy]];
const addBox = (p, size, at, bevel, color, rot = [0, 0, 0]) => p.box({ size, at, bevel, color, rot });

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

/** local shield poly (XY) -> world XYZ at offset, optional X rotation. */
const placePoly = (poly, off, dx = 0, dy = 0) => poly.map(([x, y]) => [x + off[0] + dx, y + off[1] + dy, off[2]]);

/** Ring emblem facing -Z (ring.tube axis = local Y mapped to world Z). */
function emblemRing(p, { at, R, dr = 0.045, dy = 0.028, seg = 12, color = C.accent, rot = [90, 0, 0] }) {
  p.ring({ R, seg, at, rot, section: ringRect(dr, dy), color });
}

// ===========================================================================
// 1. lair_aegis_statue — [1.8, 3.8, 1.6] — weathered bronze guardian statue
// ===========================================================================
function buildStatue(lod) {
  const p = new Part('lair_aegis_statue');
  const seg = lod ? 8 : 10;
  const tubeSeg = lod ? 5 : 6;

  // ---- stepped stone base (3 steps), top at y = 0.66 ----
  addBox(p, [1.80, 0.24, 1.60], [0, 0.12, 0], lod ? 0 : 0.04, C.stoneDark);
  addBox(p, [1.56, 0.22, 1.38], [0, 0.35, 0], lod ? 0 : 0.035, C.stone);
  addBox(p, [1.32, 0.20, 1.16], [0, 0.56, 0], lod ? 0 : 0.03, C.stoneLight);
  if (!lod) {
    // chipped corner block missing from step 1 (front-left) + loose chip
    addBox(p, [0.22, 0.20, 0.20], [-0.86, 0.12, 0.70], 0.025, C.stoneDeep, [0, 12, 0]);
    addBox(p, [0.16, 0.09, 0.13], [-0.52, 0.045, -0.74], 0.02, C.stoneDark, [0, -22, 0]);
    addBox(p, [0.13, 0.06, 0.11], [0.66, 0.58, -0.42], 0.015, C.bronzeDark, [0, 28, 0]);
    // bronze studs along step-2 corners
    for (const [x, z] of [[-0.65, -0.56], [0.65, -0.56], [-0.65, 0.56], [0.65, 0.56]]) {
      p.ico({ r: 0.045, detail: 0, at: [x, 0.35, z], scale: [1, 1, 1], color: C.brassLight });
    }
    // moss / verdigris patches on the steps
    p.ico({ r: 0.20, detail: 0, floor: -0.10, at: [-0.80, 0.24, -0.62], scale: [1.2, 0.45, 0.9], rot: [0, 25, 0], color: C.moss });
    p.ico({ r: 0.16, detail: 0, floor: -0.08, at: [0.52, 0.46, 0.48], scale: [1.1, 0.45, 0.9], rot: [0, -15, 0], color: C.mossDark });
    p.ico({ r: 0.12, detail: 0, floor: -0.06, at: [0.34, 0.66, -0.50], scale: [1.3, 0.4, 0.8], rot: [0, 40, 0], color: C.mossLight });
  } else {
    p.ico({ r: 0.20, detail: 0, floor: -0.10, at: [-0.80, 0.24, -0.62], scale: [1.2, 0.45, 0.9], color: C.moss });
    p.ico({ r: 0.16, detail: 0, floor: -0.08, at: [0.52, 0.46, 0.48], scale: [1.1, 0.45, 0.9], color: C.mossDark });
  }

  // ---- legs: boots, greaves, knee cops, thighs ----
  for (const s of [-1, 1]) {
    addBox(p, [0.30, 0.22, 0.48], [s * 0.22, 0.77, -0.06], lod ? 0 : 0.035, C.bronzeDark);
    if (!lod) addBox(p, [0.32, 0.06, 0.14], [s * 0.22, 0.90, -0.20], 0.015, C.bronzeLight); // toe cap
    p.tube({
      points: [[s * 0.22, 0.86, 0.0], [s * 0.227, 1.20, -0.01], [s * 0.22, 1.48, 0.0]],
      radii: [0.145, 0.16, 0.175], seg: tubeSeg, phase: 45,
      color: ({ span }) => (span === 0 ? C.tealGray : C.tealGrayLight),
    });
    if (!lod) {
      // shin ridge plate
      addBox(p, [0.10, 0.42, 0.06], [s * 0.22, 1.18, -0.165], 0.02, C.bronze, [-4, 0, 0]);
    }
    p.ico({ r: 0.125, detail: 1, at: [s * 0.22, 1.53, -0.13], scale: [1.0, 1.0, 0.85], color: C.bronze });
    // thigh under tasset
    addBox(p, [0.24, 0.30, 0.32], [s * 0.21, 1.63, 0.02], 0, C.tealGrayDark);
  }
  // hips / pelvis block
  addBox(p, [0.64, 0.30, 0.40], [0, 1.66, 0.02], lod ? 0 : 0.03, C.tealGray);

  // ---- tassets & linen tabard ----
  addBox(p, [0.28, 0.66, 0.07], [0, 1.38, -0.255], lod ? 0 : 0.018, C.linen, [-3, 0, 0]);
  if (!lod) {
    addBox(p, [0.30, 0.07, 0.085], [0, 1.10, -0.285], 0.012, C.brassLight, [-3, 0, 0]);
  }
  for (const s of [-1, 1]) {
    addBox(p, [0.15, 0.50, 0.36], [s * 0.345, 1.42, -0.02], lod ? 0 : 0.025, C.bronzeDark, [0, 0, s * 7]);
  }
  addBox(p, [0.50, 0.46, 0.07], [0, 1.44, 0.24], 0, C.bronzeDark);
  // belt + buckle
  addBox(p, [0.68, 0.14, 0.47], [0, 1.80, 0.01], lod ? 0 : 0.03, C.bronzeDark);
  addBox(p, [0.17, 0.17, 0.05], [0, 1.80, -0.245], lod ? 0 : 0.02, C.brassLight);
  if (!lod) {
    for (const x of [-0.24, 0.24]) p.ico({ r: 0.03, detail: 0, at: [x, 1.80, -0.25], scale: [1, 1, 0.5], color: C.brassDark });
  }

  // ---- torso ----
  addBox(p, [0.62, 0.16, 0.42], [0, 1.91, 0.01], lod ? 0 : 0.025, C.tealGrayLight); // abdomen
  addBox(p, [0.76, 0.62, 0.46], [0, 2.24, 0.02], lod ? 0 : 0.055, C.bronze);
  addBox(p, [0.52, 0.46, 0.10], [0, 2.26, -0.225], lod ? 0 : 0.03, C.bronzeLight); // chest plate
  if (!lod) {
    addBox(p, [0.76, 0.10, 0.06], [0, 2.50, -0.19], 0.02, C.brassDark, [8, 0, 0]); // collar trim
    addBox(p, [0.62, 0.46, 0.09], [0, 2.24, 0.265], 0.03, C.bronzeDark); // back plate
  }
  // chest ring emblem (accent teal)
  emblemRing(p, { at: [0, 2.28, -0.285], R: 0.145, dr: lod ? 0.035 : 0.045, dy: 0.03, seg: 10, color: C.accent });
  p.ico({ r: lod ? 0.055 : 0.06, detail: lod ? 0 : 1, at: [0, 2.28, -0.29], scale: [1, 1, 0.38], color: C.accentDark });

  // ---- pauldrons (broad, layered) ----
  for (const s of [-1, 1]) {
    p.ico({ r: 1, detail: 1, at: [s * 0.56, 2.44, 0.02], scale: [0.31, 0.26, 0.38], color: C.bronze });
    addBox(p, [0.36, 0.15, 0.48], [s * 0.59, 2.22, 0.02], lod ? 0 : 0.035, C.bronzeDark);
    if (!lod) {
      addBox(p, [0.30, 0.10, 0.42], [s * 0.60, 2.08, 0.02], 0.025, C.tealGray, [0, 0, -s * 14]);
      p.ico({ r: 0.05, detail: 0, at: [s * 0.70, 2.46, -0.20], scale: [1, 1, 0.7], color: C.brassDark });
    }
  }

  // ---- arms ----
  // shield-side arm (statue's left = -X): bent forward, gauntlet on shield back
  p.tube({ points: [[-0.58, 2.32, 0.02], [-0.68, 2.08, -0.04], [-0.68, 1.90, -0.10]], radii: [0.145, 0.13, 0.12], seg: tubeSeg, phase: 45, color: C.tealGray });
  p.ico({ r: 0.12, detail: 0, at: [-0.68, 1.88, -0.11], scale: [1, 1, 1], color: C.bronze });
  p.tube({ points: [[-0.68, 1.86, -0.12], [-0.56, 1.72, -0.26], [-0.42, 1.60, -0.40]], radii: [0.12, 0.11, 0.10], seg: tubeSeg, phase: 45, color: C.bronze });
  p.ico({ r: 0.115, detail: 0, at: [-0.38, 1.57, -0.42], scale: [1.05, 1.0, 0.95], color: C.bronzeDark });
  // spear-side arm (+X): forearm forward, fist around shaft
  p.tube({ points: [[0.58, 2.32, 0.02], [0.69, 2.08, 0.0], [0.69, 1.92, -0.04]], radii: [0.145, 0.13, 0.12], seg: tubeSeg, phase: 45, color: C.tealGray });
  p.ico({ r: 0.12, detail: 0, at: [0.69, 1.90, -0.05], scale: [1, 1, 1], color: C.bronze });
  p.tube({ points: [[0.69, 1.88, -0.06], [0.68, 1.72, -0.16], [0.66, 1.58, -0.25]], radii: [0.12, 0.11, 0.10], seg: tubeSeg, phase: 45, color: C.bronze });
  p.ico({ r: 0.12, detail: 0, at: [0.65, 1.54, -0.27], scale: [1.0, 1.05, 1.0], color: C.bronzeDark });

  // ---- helm with crest & teal plume ridge ----
  p.lathe({ profile: [[0.15, 2.50], [0.18, 2.58], [0.16, 2.67]], seg: seg, phase: 18, color: C.tealGrayDark });
  p.lathe({
    profile: lod
      ? [[0.24, 2.62], [0.30, 2.72], [0.31, 2.90], [0.26, 3.08], [0.16, 3.20], [0, 3.24]]
      : [[0.24, 2.62], [0.30, 2.70], [0.32, 2.84], [0.31, 2.98], [0.27, 3.10], [0.19, 3.20], [0.09, 3.25], [0, 3.26]],
    seg, phase: 15, scale: [1.0, 1.0, 0.96],
    color: ({ band }) => (band <= 1 ? C.bronzeMid : band <= 3 ? C.bronze : C.bronzeLight),
  });
  // visor / nasal
  addBox(p, [0.34, 0.09, 0.07], [0, 2.94, -0.27], lod ? 0 : 0.015, C.tealGrayDark);
  addBox(p, [0.075, 0.30, 0.08], [0, 2.82, -0.285], lod ? 0 : 0.018, C.bronzeDark);
  if (!lod) {
    addBox(p, [0.42, 0.07, 0.10], [0, 3.04, -0.255], 0.02, C.bronzeLight); // brow band
    for (const s of [-1, 1]) {
      addBox(p, [0.10, 0.26, 0.12], [s * 0.19, 2.80, -0.20], 0.02, C.bronzeDark, [0, 0, s * 4]); // cheek guards
      p.ico({ r: 0.032, detail: 0, at: [s * 0.10, 2.94, -0.30], scale: [1, 1, 0.6], color: C.accentDark }); // eyes
    }
  }
  // crest ridge arc over the helm
  p.tube({
    points: lod
      ? [[0, 3.20, -0.24], [0, 3.40, -0.02], [0, 3.22, 0.26]]
      : [[0, 3.18, -0.25], [0, 3.36, -0.16], [0, 3.43, 0.0], [0, 3.36, 0.14], [0, 3.18, 0.26]],
    radii: 0.055, seg: 4, phase: 45, color: C.brassLight,
  });
  // teal plume ridge fin (in ZY plane)
  const plume = lod
    ? [[-0.26, 0], [-0.30, 0.24], [-0.10, 0.40], [0.10, 0.34], [0.26, 0.20], [0.24, 0]]
    : [[-0.26, 0], [-0.31, 0.14], [-0.28, 0.32], [-0.18, 0.44], [-0.08, 0.36],
      [0.0, 0.47], [0.08, 0.36], [0.16, 0.42], [0.24, 0.30], [0.27, 0.14], [0.22, 0]];
  p.extrude({
    poly: plume, depth: lod ? 0.12 : 0.15, bevel: lod ? 0 : 0.02, at: [0, 3.30, 0.02], rot: [0, 90, 0],
    color: ({ c }) => (c[1] < 3.48 ? C.tealGrayLight : C.verdigris),
  });
  // plume tail down the back
  p.tube({ points: [[0, 3.30, 0.16], [0, 3.02, 0.30], [0, 2.70, 0.33]], radii: [0.075, 0.06, 0.03], seg: 4, phase: 45, color: C.verdigris });

  // ---- spear (statue's right hand, planted on base) ----
  p.tube({
    points: [[0.67, 0.66, -0.25], [0.66, 1.54, -0.265], [0.645, 2.55, -0.235], [0.635, 3.02, -0.22]],
    radii: [0.05, 0.047, 0.042, 0.04], seg: lod ? 4 : 6, phase: 45, color: C.timber,
  });
  p.tube({ points: [[0.67, 0.66, -0.25], [0.667, 0.78, -0.251]], radii: 0.062, seg: lod ? 5 : 6, phase: 45, color: C.brassDark });
  p.tube({ points: [[0.644, 2.50, -0.236], [0.638, 2.68, -0.23]], radii: 0.055, seg: lod ? 4 : 6, phase: 45, color: C.brassDark });
  p.extrude({
    poly: [[-0.085, 0], [-0.135, 0.11], [-0.045, 0.40], [0, 0.52], [0.045, 0.40], [0.135, 0.11], [0.085, 0]],
    depth: 0.055, bevel: lod ? 0 : 0.012, at: [0.632, 3.02, -0.22],
    color: ({ c }) => (c[1] > 3.34 ? C.bronzeLight : C.bronze),
  });

  // ---- big tower shield resting in front, cracked chunk missing at top-right corner ----
  const shieldPoly = [
    [-0.45, 1.60], [0.10, 1.60], [0.03, 1.47], [0.19, 1.40], [0.12, 1.26],
    [0.27, 1.22], [0.21, 1.10], [0.45, 1.02],
    [0.45, 0.92], [0.20, 0.30], [0.0, 0.0], [-0.20, 0.30], [-0.45, 0.92],
  ];
  const SO = [-0.14, 0.66, -0.50];
  p.extrude({
    poly: placePoly(shieldPoly, SO), depth: 0.12, bevel: lod ? 0 : 0.025,
    color: ({ n, c }) => {
      if (n[2] > 0.8) return C.bronzeDark;         // back face
      if (c[1] > 2.02) return C.bronzeMid;
      return C.bronze;
    },
  });
  // brass rim following the perimeter on the face (with the missing chunk)
  const rimPts = lod
    ? [[0, 0.0], [-0.20, 0.30], [-0.45, 0.92], [-0.45, 1.60], [0.10, 1.60], [0.30, 1.28], [0.45, 1.02], [0.45, 0.92], [0.20, 0.30], [0, 0.0]]
    : [[0, 0.0], [-0.20, 0.30], [-0.45, 0.92], [-0.45, 1.60], [0.10, 1.60], [0.03, 1.47], [0.19, 1.40], [0.12, 1.26],
      [0.27, 1.22], [0.21, 1.10], [0.45, 1.02], [0.45, 0.92], [0.20, 0.30], [0, 0.0]];
  p.tube({
    points: rimPts.map(([x, y]) => [x + SO[0], y + SO[1], SO[2] - 0.055]),
    radii: lod ? 0.034 : 0.036, seg: lod ? 3 : 4, phase: 45, color: C.brassLight,
  });
  // shield ring emblem (accent teal, sparing)
  emblemRing(p, { at: [SO[0] - 0.06, SO[1] + 0.86, SO[2] - 0.068], R: 0.185, dr: lod ? 0.038 : 0.048, dy: 0.026, seg: 10, color: C.accent });
  p.ico({ r: 0.062, detail: lod ? 0 : 1, at: [SO[0] - 0.06, SO[1] + 0.86, SO[2] - 0.072], scale: [1, 1, 0.36], color: C.accentDark });
  if (!lod) {
    // shield edge rivets + verdigris patch + fracture highlight at the chunk
    for (const [x, y] of [[-0.38, 1.50], [0.04, 1.52], [-0.38, 0.90]]) {
      p.ico({ r: 0.03, detail: 0, at: [SO[0] + x, SO[1] + y, SO[2] - 0.068], scale: [1, 1, 0.55], color: C.brassDark });
    }
    p.ico({ r: 0.13, detail: 0, at: [SO[0] - 0.24, SO[1] + 0.33, SO[2] - 0.058], scale: [1.1, 0.85, 0.10], rot: [0, 0, 20], color: C.verdigris });
    addBox(p, [0.035, 0.26, 0.03], [SO[0] + 0.18, SO[1] + 1.36, SO[2] - 0.066], 0, C.bronzeDeep, [0, 0, -28]); // crack
    // shield handle blocks on the back
    addBox(p, [0.08, 0.30, 0.07], [SO[0] - 0.06, SO[1] + 0.88, SO[2] + 0.095], 0.015, C.bronzeDark);
  } else {
    p.ico({ r: 0.13, detail: 0, at: [SO[0] - 0.24, SO[1] + 0.33, SO[2] - 0.058], scale: [1.1, 0.85, 0.10], color: C.verdigris });
  }

  // ---- moss / verdigris on armour ----
  const mossSpots = lod
    ? [[0.56, 2.66, 0.12, 0.14, C.mossDark], [-0.36, 1.02, -0.31, 0.10, C.moss]]
    : [[0.50, 2.68, 0.16, 0.15, C.mossDark], [-0.38, 1.04, -0.30, 0.11, C.moss]];
  for (const [x, y, z, rad, col] of mossSpots) {
    p.ico({ r: rad, detail: 0, at: [x, y, z], scale: [1.3, 0.5, 1.1], rot: [0, 30, 0], color: col });
  }

  // centre X/Z, ground, and scale height to 3.80
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  const bb = bounds([p]);
  const k = 3.80 / bb.size[1];
  if (Math.abs(k - 1) > 0.002) {
    for (const t of p.tris) t.v = t.v.map((v) => [v[0] * k, v[1] * k, v[2] * k]);
  }
  return { part: p, solid: true };
}

// ===========================================================================
// 2. lair_aegis_shield_rack — [2.6, 2.4, 1.0] — rack with 3 tower shields
// ===========================================================================
function towerShieldPoly(scaleX = 1.0, bent = false) {
  const base = [
    [-0.34, 1.44], [-0.36, 1.32], [-0.36, 0.42], [-0.22, 0.14], [0, 0.0],
    [0.22, 0.14], [0.36, 0.42], [0.36, 1.32], [0.34, 1.44], [0.18, 1.52], [-0.18, 1.52],
  ];
  let poly = base;
  if (bent) {
    // bent + clipped top-right corner
    poly = [
      [-0.34, 1.44], [-0.36, 1.32], [-0.36, 0.42], [-0.22, 0.14], [0, 0.0],
      [0.22, 0.14], [0.36, 0.42], [0.36, 1.20], [0.26, 1.34], [0.10, 1.46], [-0.18, 1.52],
    ];
  }
  return poly.map(([x, y]) => [x * scaleX, y]);
}

function buildShieldRack(lod) {
  const p = new Part('lair_aegis_shield_rack');
  const r = rng(2112);

  // ---- ground skids ----
  for (const x of [-1.08, 1.08]) {
    addBox(p, [0.18, 0.14, 1.0], [x, 0.07, 0], lod ? 0 : 0.025, C.timberDark);
    if (!lod) addBox(p, [0.20, 0.04, 0.10], [x, 0.135, 0], 0, C.iron);
  }

  // ---- A-frame legs (front z-, back z+), 9 deg splay ----
  for (const x of [-1.08, 1.08]) {
    addBox(p, [0.14, 2.32, 0.14], [x, 1.16, -0.22], lod ? 0 : 0.025, C.timber, [9.0, 0, 0]);
    addBox(p, [0.14, 2.32, 0.14], [x, 1.16, 0.22], lod ? 0 : 0.025, C.timber, [-9.0, 0, 0]);
    // iron straps on legs
    const bands = lod ? [1.92, 0.55] : [1.92, 1.30, 0.55];
    for (const y of bands) {
      const dz = y * 0.158; // tan(9deg)
      addBox(p, [0.17, 0.08, 0.17], [x, y, -0.22 + dz], 0, C.iron);
      addBox(p, [0.17, 0.08, 0.17], [x, y, 0.22 - dz], 0, C.iron);
    }
    // top iron finial cap
    addBox(p, [0.17, 0.11, 0.22], [x, 2.365, 0], lod ? 0 : 0.02, C.ironLight);
    if (!lod) p.ico({ r: 0.065, detail: 0, at: [x, 2.44, 0], scale: [1, 1.1, 1], color: C.iron });
    // foot iron shoe
    addBox(p, [0.17, 0.07, 0.20], [x, 0.035, 0.415], 0, C.iron);
    addBox(p, [0.17, 0.07, 0.20], [x, 0.035, -0.415], 0, C.iron);
  }

  // ---- rails / beams ----
  addBox(p, [2.60, 0.20, 0.24], [0, 2.22, 0], lod ? 0 : 0.035, C.timber);                // top beam
  addBox(p, [2.40, 0.13, 0.13], [0, 1.96, 0.22], lod ? 0 : 0.02, C.timberDark);         // back upper rail
  addBox(p, [2.44, 0.12, 0.22], [0, 0.38, -0.28], lod ? 0 : 0.025, C.timberLight);      // shield shelf
  addBox(p, [2.34, 0.12, 0.14], [0, 0.44, 0.30], lod ? 0 : 0.02, C.timberDark);         // back lower rail
  if (!lod) {
    // iron corner brackets on top beam + shelf
    for (const x of [-1.20, 1.20]) {
      addBox(p, [0.12, 0.22, 0.26], [x, 2.22, 0], 0, C.iron);
      p.ico({ r: 0.035, detail: 0, at: [x, 2.22, -0.14], scale: [1, 1, 0.5], color: C.brassLight });
    }
    for (const x of [-1.00, 1.00]) addBox(p, [0.10, 0.10, 0.26], [x, 0.38, -0.28], 0, C.iron);
    // shelf support brackets
    for (const x of [-0.55, 0.55]) addBox(p, [0.09, 0.26, 0.14], [x, 0.20, -0.24], 0.015, C.timberDark, [-28, 0, 0]);
  }
  // ---- back cross braces ----
  addBox(p, [0.11, 1.72, 0.09], [0, 1.18, 0.30], lod ? 0 : 0.02, C.timberDark, [0, 0, 38]);
  addBox(p, [0.11, 1.72, 0.09], [0, 1.18, 0.32], lod ? 0 : 0.02, C.timberDark, [0, 0, -38]);
  if (!lod) p.ico({ r: 0.07, detail: 0, at: [0, 1.18, 0.33], scale: [1, 1, 0.5], color: C.iron });

  // ---- three tower shields leaning on the rack ----
  const shieldDefs = [
    { x: -0.82, face: C.tealGray, emblem: 'ring', tilt: 7, z: -0.34 },
    { x: 0.0, face: C.bronze, emblem: 'chevron', tilt: 6, z: -0.36 },
    { x: 0.82, face: C.bronzeDark, emblem: 'tower', tilt: 8, z: -0.34 },
  ];
  const emblemOnShield = (wp, def, cx, cy, cz) => {
    if (def.emblem === 'ring') {
      emblemRing(wp, { at: [cx, cy, cz], R: 0.155, dr: lod ? 0.036 : 0.045, dy: 0.026, seg: 10, color: C.accent });
      wp.ico({ r: 0.055, detail: 0, at: [cx, cy, cz - 0.004], scale: [1, 1, 0.4], color: C.accentDark });
    } else if (def.emblem === 'chevron') {
      // dark bronze chevron (double bar ^) built from 4 rotated boxes for strong contrast
      for (const s of [-1, 1]) {
        addBox(wp, [0.25, 0.075, 0.045], [cx + s * 0.105, cy + 0.045, cz], lod ? 0 : 0.012, C.bronzeDeep, [0, 0, s * 36]);
        addBox(wp, [0.21, 0.065, 0.045], [cx + s * 0.085, cy - 0.125, cz], lod ? 0 : 0.012, C.brassDark, [0, 0, s * 36]);
      }
    } else {
      // tower pictogram: block + three merlons + base bar (no letters)
      addBox(wp, [0.17, 0.24, 0.045], [cx, cy - 0.03, cz], lod ? 0 : 0.01, C.brassLight);
      for (const dx of [-0.07, 0, 0.07]) addBox(wp, [0.045, 0.075, 0.045], [cx + dx, cy + 0.125, cz], 0, C.brassLight);
      addBox(wp, [0.27, 0.05, 0.045], [cx, cy - 0.175, cz], 0, C.brassDark);
    }
  };
  for (const def of shieldDefs) {
    const sp = new Part('shield');
    const poly = towerShieldPoly(def.x === 0.0 ? 1.0 : 0.96, def.emblem === 'chevron');
    const isBent = def.emblem === 'chevron';
    sp.extrude({
      poly, depth: 0.10, bevel: lod ? 0 : 0.022,
      color: ({ n, c }) => {
        if (n[2] > 0.8) return C.bronzeDeep;
        if (def.emblem === 'ring') return c[1] > 1.1 ? C.tealGray : C.tealGrayLight;
        if (isBent) return c[0] > 0.15 ? C.bronzeLight : C.bronze;
        return c[1] > 1.0 ? C.bronzeDark : C.bronzeDeep;
      },
    });
    // brass rim
    const rimPts = poly.map(([x, y]) => [x, y, -0.045]);
    rimPts.push([poly[0][0], poly[0][1], -0.045]);
    if (lod) {
      // LOD1 rim: just sides + top (omits bottom tip loop for budget)
      sp.tube({ points: rimPts.slice(1, 10), radii: 0.032, seg: 3, phase: 45, color: C.brassLight });
    } else {
      sp.tube({ points: rimPts, radii: 0.036, seg: 4, phase: 45, color: C.brassLight });
    }
    // emblem on the face (local coords, z slightly proud of face z=-0.05)
    emblemOnShield(sp, def, 0, 0.92, -0.072);
    if (!lod) {
      // rivets at the top corners of the rim
      for (const [x, y] of [[-0.26, 1.34], [0.26, 1.34]]) {
        sp.ico({ r: 0.028, detail: 0, at: [x, y, -0.06], scale: [1, 1, 0.5], color: C.brassDark });
      }
    }
    if (isBent) {
      // bent corner flap + dent patch
      addBox(sp, [0.24, 0.045, 0.10], [0.25, 1.34, -0.10], 0, C.brassLight, [0, 0, -42]);
      if (!lod) {
        sp.ico({ r: 0.13, detail: 0, at: [-0.16, 0.55, -0.055], scale: [1.25, 0.95, 0.16], rot: [0, 0, 25], color: C.bronzeDeep });
        addBox(sp, [0.045, 0.26, 0.03], [-0.08, 0.60, -0.065], 0, C.bronzeDeep, [0, 0, 22]);
      }
    }
    if (def.emblem === 'tower') {
      // verdigris patch kept inside the shield face
      sp.ico({ r: lod ? 0.10 : 0.11, detail: 0, at: [-0.12, 0.34, -0.058], scale: [1.1, 0.8, 0.10], rot: [0, 0, -15], color: C.verdigris });
    }
    warpPart(sp, { rot: [def.tilt, 0, 0], pivot: [0, 0, 0], ground: false });
    for (const t of sp.tris) t.v = t.v.map((v) => [v[0] + def.x, v[1] + 0.44, v[2] + def.z]);
    mergePart(p, sp);
    // top edge rests on rack top? lean top touches upper rail/top beam region
  }
  // shield top edge keeper rail (timber hook over centre shield)
  if (!lod) addBox(p, [0.66, 0.09, 0.12], [0, 2.02, 0.02], 0.015, C.timberDark);

  // ---- heavy chains draped across the rack ----
  const chain = (pts, rad) => p.tube({
    points: pts, radii: rad, seg: 4, phase: 45,
    color: ({ span }) => (span % 2 ? C.iron : C.ironDark),
  });
  // chain 1: upper sag across all three shields
  chain(lod
    ? [[-1.05, 2.02, -0.10], [-0.80, 1.84, -0.25], [-0.40, 1.70, -0.285], [0, 1.66, -0.285], [0.40, 1.72, -0.285], [0.80, 1.88, -0.25], [1.05, 2.06, -0.10]]
    : [[-1.07, 2.04, -0.10], [-0.92, 1.93, -0.19], [-0.80, 1.85, -0.255], [-0.58, 1.76, -0.285], [-0.38, 1.71, -0.29],
      [0, 1.66, -0.29], [0.38, 1.72, -0.29], [0.58, 1.78, -0.285], [0.80, 1.89, -0.255], [0.92, 1.97, -0.19], [1.07, 2.08, -0.10]], 0.036);
  // chain 2: lower sag looping across the outer shields
  chain(lod
    ? [[-1.05, 1.48, -0.24], [-0.82, 1.26, -0.30], [-0.36, 1.14, -0.31], [-0.10, 1.22, -0.30], [0.10, 1.24, -0.30], [0.82, 1.32, -0.30], [1.05, 1.55, -0.24]]
    : [[-1.05, 1.50, -0.235], [-0.94, 1.36, -0.27], [-0.80, 1.26, -0.30], [-0.50, 1.16, -0.315], [-0.20, 1.18, -0.31],
      [0.12, 1.25, -0.305], [0.52, 1.27, -0.31], [0.82, 1.33, -0.30], [0.96, 1.42, -0.27], [1.05, 1.57, -0.235]], 0.034);
  // chain link knobs
  const linkPts = lod
    ? [[-0.80, 1.85, -0.255], [-0.40, 1.71, -0.29], [0.0, 1.66, -0.29], [0.40, 1.72, -0.29], [0.80, 1.89, -0.255], [-0.82, 1.27, -0.30], [0.82, 1.33, -0.30]]
    : [[-0.92, 1.93, -0.19], [-0.68, 1.80, -0.27], [-0.38, 1.71, -0.29], [0.0, 1.66, -0.29], [0.38, 1.72, -0.29], [0.68, 1.84, -0.27], [0.92, 1.97, -0.19],
      [-0.94, 1.36, -0.27], [-0.50, 1.16, -0.315], [0.12, 1.25, -0.305], [0.82, 1.33, -0.30]];
  for (const [x, y, z] of linkPts) {
    p.ico({ r: 0.052, detail: 0, at: [x, y, z], scale: [1.15, 0.9, 0.9], color: C.iron });
  }
  // chain anchor shackles on the legs
  for (const [x, y, z] of [[-1.08, 2.04, -0.10], [1.08, 2.08, -0.10], [-1.08, 1.52, -0.23], [1.08, 1.58, -0.23]]) {
    addBox(p, [0.20, 0.12, 0.13], [x, y, z], lod ? 0 : 0.02, C.ironLight);
  }

  // ---- 2 base weights (stone blocks with iron strap + ring) ----
  const weights = [
    { x: -1.08, z: -0.38, col: C.stoneDark, rotY: 0 },
    { x: 1.08, z: 0.38, col: C.stone, rotY: 180 },
  ];
  for (const wdef of weights) {
    addBox(p, [0.30, 0.24, 0.22], [wdef.x, 0.26, wdef.z], lod ? 0 : 0.03, wdef.col, [0, wdef.rotY, 0]);
    addBox(p, [0.32, 0.045, 0.24], [wdef.x, 0.26, wdef.z], 0, C.iron, [0, wdef.rotY, 0]);
    p.ring({ R: 0.055, seg: lod ? 6 : 8, at: [wdef.x, 0.40, wdef.z], rot: [0, 0, 0], section: ringRect(0.02, 0.02), color: C.ironLight });
    if (!lod) {
      p.ico({ r: 0.07, detail: 0, at: [wdef.x + 0.11, 0.36, wdef.z - 0.08], scale: [1.2, 0.5, 1.0], color: C.moss });
    }
  }

  // ---- timber grain / pegs + moss at feet ----
  if (!lod) {
    for (const x of [-0.55, 0.0, 0.55]) p.ico({ r: 0.032, detail: 0, at: [x, 2.22, -0.125], scale: [1, 1, 0.6], color: C.brassDark });
    p.ico({ r: 0.14, detail: 0, floor: -0.07, at: [-0.62, 0.14, 0.44], scale: [1.3, 0.45, 0.8], rot: [0, 15, 0], color: C.mossDark });
    p.ico({ r: 0.11, detail: 0, floor: -0.055, at: [0.42, 0.10, -0.46], scale: [1.2, 0.45, 0.8], color: C.moss });
  }

  warpPart(p, { ground: true, centerX: true, centerZ: true });
  const bb = bounds([p]);
  // fit to target width 2.60 and height 2.40 by uniform-ish scale on Y only if needed
  const ky = 2.40 / bb.size[1];
  if (Math.abs(ky - 1) > 0.01) for (const t of p.tris) t.v = t.v.map((v) => [v[0], v[1] * ky, v[2]]);
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 3. trophy_aegis_shield — [1.2, 1.6, 0.6] — captured shield on stone plinth
// ===========================================================================
function buildTrophyShield(lod) {
  const p = new Part('trophy_aegis_shield');

  // ---- stone plinth (0 .. y 0.56) ----
  addBox(p, [1.16, 0.12, 0.56], [0, 0.06, 0], lod ? 0 : 0.03, C.stoneDark);            // base step
  addBox(p, [0.92, 0.34, 0.42], [0, 0.29, 0], lod ? 0 : 0.035, C.stone);              // plinth block
  addBox(p, [1.06, 0.10, 0.50], [0, 0.51, 0], lod ? 0 : 0.03, C.stoneLight);          // top cap
  if (!lod) {
    // chipped front-left corner of base + moss
    addBox(p, [0.20, 0.10, 0.14], [-0.52, 0.05, -0.20], 0.02, C.stoneDeep, [0, 12, 0]);
    addBox(p, [0.11, 0.06, 0.09], [0.38, 0.032, -0.235], 0.015, C.stoneDark, [0, -25, 0]);
    p.ico({ r: 0.13, detail: 0, floor: -0.07, at: [-0.44, 0.11, 0.17], scale: [1.15, 0.5, 0.85], rot: [0, 20, 0], color: C.moss });
    p.ico({ r: 0.10, detail: 0, floor: -0.05, at: [0.44, 0.10, -0.16], scale: [1.05, 0.5, 0.8], color: C.mossDark });
    p.ico({ r: 0.09, detail: 0, floor: -0.045, at: [-0.28, 0.56, -0.14], scale: [1.25, 0.45, 0.8], rot: [0, 35, 0], color: C.mossLight });
    // corner studs on plinth block
    for (const [x, z] of [[-0.38, -0.21], [0.38, -0.21], [-0.38, 0.21], [0.38, 0.21]]) {
      p.ico({ r: 0.032, detail: 0, at: [x, 0.29, z], scale: [1, 1, 1], color: C.brassDark });
    }
  } else {
    p.ico({ r: 0.13, detail: 0, floor: -0.07, at: [-0.44, 0.11, 0.17], scale: [1.15, 0.5, 0.85], color: C.moss });
  }

  // ---- brass plaque with pictogram (no letters) on the plinth front ----
  addBox(p, [0.40, 0.22, 0.035], [0, 0.29, -0.225], lod ? 0 : 0.012, C.brassLight);
  if (!lod) {
    for (const [x, y] of [[-0.17, 0.37], [0.17, 0.37], [-0.17, 0.21], [0.17, 0.21]]) {
      p.ico({ r: 0.018, detail: 0, at: [x, y, -0.245], scale: [1, 1, 0.6], color: C.brassDark });
    }
  }
  // pictogram: tiny shield outline (ring) + chevron marks
  p.ring({ R: 0.052, seg: lod ? 6 : 8, at: [-0.085, 0.30, -0.246], rot: [90, 0, 0], section: ringRect(0.016, 0.012), color: C.bronzeDeep });
  p.ico({ r: 0.022, detail: 0, at: [-0.085, 0.30, -0.25], scale: [1, 1, 0.5], color: C.bronzeDeep });
  addBox(p, [0.10, 0.026, 0.02], [0.085, 0.335, -0.246], 0, C.bronzeDeep);
  addBox(p, [0.07, 0.026, 0.02], [0.075, 0.285, -0.246], 0, C.bronzeDeep);
  addBox(p, [0.04, 0.026, 0.02], [0.065, 0.235, -0.246], 0, C.bronzeDeep);

  // ---- back support struts holding the shield upright ----
  for (const s of [-1, 1]) {
    p.tube({
      points: [[s * 0.26, 0.58, 0.19], [s * 0.26, 0.95, 0.12], [s * 0.26, 1.28, 0.05]],
      radii: [0.042, 0.038, 0.036], seg: lod ? 4 : 5, phase: 45, color: C.iron,
    });
    addBox(p, [0.14, 0.07, 0.14], [s * 0.26, 0.585, 0.19], lod ? 0 : 0.015, C.ironDark);
    if (!lod) p.ico({ r: 0.028, detail: 0, at: [s * 0.26, 0.585, 0.19], scale: [1, 1, 1], color: C.brassLight });
  }
  // rear foot bar
  addBox(p, [0.70, 0.06, 0.09], [0, 0.59, 0.19], lod ? 0 : 0.015, C.timberDark);

  // ---- battered bronze tower shield with big jagged chunk missing lower-right ----
  // local origin at shield bottom centre; placed at world [0.02, 0.56, -0.02]
  const shieldPoly = [
    [-0.50, 0.90], [-0.38, 1.02], [0.38, 1.02], [0.50, 0.90], [0.50, 0.52],
    [0.40, 0.49], [0.44, 0.39], [0.27, 0.35], [0.33, 0.26], [0.16, 0.22],
    [0.19, 0.13], [0.03, 0.05],
    [-0.17, 0.12], [-0.32, 0.29], [-0.46, 0.50], [-0.50, 0.56],
  ];
  const SO = [0.02, 0.56, -0.02];
  p.extrude({
    poly: placePoly(shieldPoly, SO), depth: 0.12, bevel: lod ? 0 : 0.026,
    color: ({ n, c }) => {
      if (n[2] > 0.8) return C.bronzeDeep;            // back face
      if (c[1] > 1.36) return C.bronzeMid;
      if (c[1] < 0.86) return C.bronzeDark;
      return C.bronze;
    },
  });
  // bent brass rim along perimeter, broken at the missing chunk and bent outward
  const rimA = lod
    ? [[-0.50, 0.56], [-0.50, 0.90], [-0.38, 1.02], [0.38, 1.02], [0.50, 0.90], [0.50, 0.55], [0.40, 0.49]]
    : [[-0.46, 0.50], [-0.50, 0.56], [-0.50, 0.90], [-0.40, 0.975], [-0.33, 1.02], [0.33, 1.02], [0.40, 0.975], [0.50, 0.90], [0.50, 0.55], [0.40, 0.49]];
  const rimB = lod
    ? [[-0.46, 0.50], [-0.32, 0.29], [-0.17, 0.12], [0.03, 0.05]]
    : [[-0.46, 0.50], [-0.32, 0.29], [-0.17, 0.12], [0.03, 0.05], [0.19, 0.13], [0.16, 0.22]];
  p.tube({ points: rimA.map(([x, y]) => [x + SO[0], y + SO[1], SO[2] - 0.055]), radii: 0.033, seg: lod ? 3 : 4, phase: 45, color: C.brassLight });
  p.tube({ points: rimB.map(([x, y]) => [x + SO[0], y + SO[1], SO[2] - 0.055]), radii: 0.033, seg: lod ? 3 : 4, phase: 45, color: C.brassLight });
  // bent-out rim tip at the broken upper end of the chunk (bent forward + outward)
  p.tube({
    points: [[SO[0] + 0.50, SO[1] + 0.55, SO[2] - 0.055], [SO[0] + 0.55, SO[1] + 0.50, SO[2] - 0.09], [SO[0] + 0.57, SO[1] + 0.43, SO[2] - 0.14]],
    radii: [0.033, 0.03, 0.026], seg: lod ? 3 : 4, phase: 45, color: C.brass,
  });
  // lifted rim flap at the top-left corner
  addBox(p, [0.16, 0.045, 0.09], [SO[0] - 0.44, SO[1] + 1.01, SO[2] - 0.075], 0, C.brass, [0, 0, 30]);
  // rivets + bent crease near the top-right
  for (const [x, y] of [[-0.42, 0.86], [0.42, 0.86], [-0.40, 0.58], [0.30, 0.94]]) {
    p.ico({ r: 0.028, detail: 0, at: [SO[0] + x, SO[1] + y, SO[2] - 0.066], scale: [1, 1, 0.55], color: C.brassDark });
  }
  if (!lod) {
    // back reinforcement strap bars on the shield rear
    addBox(p, [0.66, 0.08, 0.035], [SO[0], SO[1] + 0.78, SO[2] + 0.072], 0, C.ironDark);
    addBox(p, [0.52, 0.08, 0.035], [SO[0], SO[1] + 0.36, SO[2] + 0.072], 0, C.ironDark);
  }

  // ---- ring emblem in teal (accent) ----
  emblemRing(p, { at: [SO[0] - 0.03, SO[1] + 0.66, SO[2] - 0.068], R: 0.175, dr: lod ? 0.038 : 0.048, dy: 0.028, seg: lod ? 8 : 12, color: C.accent });
  p.ico({ r: 0.06, detail: lod ? 0 : 1, at: [SO[0] - 0.03, SO[1] + 0.66, SO[2] - 0.072], scale: [1, 1, 0.4], color: C.accentDark });
  // teal inlay bars flanking the ring
  addBox(p, [0.26, 0.045, 0.03], [SO[0] - 0.03, SO[1] + 0.90, SO[2] - 0.066], lod ? 0 : 0.008, C.accentDark);
  addBox(p, [0.20, 0.045, 0.03], [SO[0] - 0.03, SO[1] + 0.42, SO[2] - 0.066], lod ? 0 : 0.008, C.accentDark);

  // ---- battle damage: dents, gouges, verdigris, cracked chunk ----
  const damage = lod
    ? [[-0.28, 0.80, 0.10, C.verdigris], [-0.20, 0.26, 0.09, C.verdigrisLight]]
    : [[-0.29, 0.80, 0.11, C.verdigris], [-0.22, 0.26, 0.10, C.verdigrisLight], [0.24, 0.24, 0.09, C.verdigris], [0.20, 0.80, 0.085, C.verdigris]];
  for (const [x, y, rad, col] of damage) {
    p.ico({ r: rad, detail: 0, at: [SO[0] + x, SO[1] + y, SO[2] - 0.062], scale: [1.25, 0.8, 0.14], rot: [0, 0, x > 0 ? -25 : 20], color: col });
  }
  if (!lod) {
    // gouge scratches + dent crease
    addBox(p, [0.30, 0.03, 0.025], [SO[0] - 0.16, SO[1] + 0.50, SO[2] - 0.065], 0, C.bronzeDeep, [0, 0, 32]);
    addBox(p, [0.20, 0.03, 0.025], [SO[0] - 0.22, SO[1] + 0.42, SO[2] - 0.065], 0, C.bronzeDeep, [0, 0, 38]);
    addBox(p, [0.035, 0.24, 0.025], [SO[0] + 0.30, SO[1] + 0.66, SO[2] - 0.065], 0, C.bronzeDeep, [0, 0, -18]);
    p.ico({ r: 0.12, detail: 0, at: [SO[0] + 0.28, SO[1] + 0.42, SO[2] - 0.058], scale: [1.2, 0.9, 0.14], color: C.bronzeDeep });
  }

  // ---- 2 arrows/bolts stuck in the face (shafts protruding toward -Z) ----
  const bolt = (hit, tip, fletchCol, scale = 1) => {
    const dir = [tip[0] - hit[0], tip[1] - hit[1], tip[2] - hit[2]];
    const len = Math.hypot(...dir);
    const d = dir.map((v) => v / len);
    const mid = [hit[0] + d[0] * 0.02, hit[1] + d[1] * 0.02, hit[2] + d[2] * 0.02];
    p.tube({ points: [mid, tip], radii: 0.022 * scale, seg: lod ? 4 : 5, phase: 45, color: C.timberLight });
    p.tube({ points: [mid, [hit[0] + d[0] * 0.07, hit[1] + d[1] * 0.07, hit[2] + d[2] * 0.07]], radii: 0.03 * scale, seg: lod ? 4 : 5, phase: 45, color: C.ironLight });
    // fletching: 2 crossed linen vanes near the tail
    const tail = [tip[0] - d[0] * 0.045, tip[1] - d[1] * 0.045, tip[2] - d[2] * 0.045];
    if (!lod) {
      const rx = Math.atan2(d[2], d[1]) / DEG;
      addBox(p, [0.075 * scale, 0.11 * scale, 0.02 * scale], tail, 0.005, fletchCol, [rx, 0, 38]);
      addBox(p, [0.075 * scale, 0.11 * scale, 0.02 * scale], tail, 0.005, C.linenDark, [rx, 0, -38]);
    } else {
      addBox(p, [0.10 * scale, 0.03 * scale, 0.075 * scale], tail, 0, fletchCol, [0, 0, 0]);
    }
    p.ico({ r: 0.03 * scale, detail: 0, at: tip, color: C.brassLight });
  };
  // bolt 1: upper-left of face, angled up-left
  bolt([SO[0] - 0.22, SO[1] + 0.84, SO[2] - 0.06], [SO[0] - 0.32, SO[1] + 0.92, SO[2] - 0.24], C.linen);
  // bolt 2: right-lower of face, angled right-down
  bolt([SO[0] + 0.20, SO[1] + 0.62, SO[2] - 0.06], [SO[0] + 0.32, SO[1] + 0.55, SO[2] - 0.23], C.verdigrisLight);

  // ---- a broken bronze fragment lying on the plinth beside the shield ----
  addBox(p, [0.13, 0.05, 0.10], [-0.36, 0.585, -0.10], lod ? 0 : 0.012, C.bronzeDark, [0, 28, 0]);
  if (!lod) addBox(p, [0.07, 0.04, 0.06], [-0.25, 0.58, -0.15], 0.008, C.bronze, [0, -14, 0]);

  // moss on the shield lower-left rim
  p.ico({ r: 0.10, detail: 0, at: [SO[0] - 0.36, SO[1] + 0.20, SO[2] - 0.045], scale: [1.2, 0.7, 0.35], rot: [0, 0, 30], color: C.mossDark });

  warpPart(p, { ground: true, centerX: true, centerZ: true });
  const bb = bounds([p]);
  // fit height to 1.60
  const ky = 1.60 / bb.size[1];
  if (Math.abs(ky - 1) > 0.005) for (const t of p.tris) t.v = t.v.map((v) => [v[0], v[1] * ky, v[2]]);
  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: false };
}

// ===========================================================================
// build pipeline
// ===========================================================================
const ASSETS = [
  {
    name: 'lair_aegis_statue',
    target: [1.8, 3.8, 1.6],
    solid: true,
    build: buildStatue,
    meta: {
      aether_use: 'Weathered bronze guardian statue of the Aegis Titan lair, shield planted before it and spear in hand.',
      wave: 1,
      lane: 'W1-L',
      boss: 'AEGIS_TITAN',
      theme: 'lair',
      tags: ['lair', 'aegis'],
    },
  },
  {
    name: 'lair_aegis_shield_rack',
    target: [2.6, 2.4, 1.0],
    solid: true,
    build: buildShieldRack,
    meta: {
      aether_use: 'Chained timber and iron rack holding three Aegis tower shields for the lair armory.',
      wave: 1,
      lane: 'W1-L',
      boss: 'AEGIS_TITAN',
      theme: 'lair',
      tags: ['lair', 'aegis'],
    },
  },
  {
    name: 'trophy_aegis_shield',
    target: [1.2, 1.6, 0.6],
    solid: false,
    build: buildTrophyShield,
    meta: {
      aether_use: 'Captured Aegis Titan shield displayed on a stone plinth, bolt-riddled and missing a chunk.',
      wave: 1,
      lane: 'W1-L',
      boss: 'AEGIS_TITAN',
      theme: 'lair',
      tags: ['lair', 'aegis'],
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

function auditPalette(name, part) {
  const cols = new Set(part.tris.map((t) => t.c.toUpperCase()));
  const bad = [];
  for (const c of cols) {
    const r = parseInt(c.slice(1, 3), 16), g = parseInt(c.slice(3, 5), 16), b = parseInt(c.slice(5, 7), 16);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
    const sat = mx === 0 ? 0 : (mx - mn) / mx;
    if (sat > 0.62 + 1e-6) bad.push(`${c}: sat ${sat.toFixed(3)} > 0.62`);
    if (mn < 0x22) bad.push(`${c}: channel below 0x22`);
    if (mx > 0xF2) bad.push(`${c}: near white`);
  }
  console.log(`palette ${name}: ${cols.size} colours, ${bad.length ? 'VIOLATIONS ' + bad.join('; ') : 'OK'}`);
  return bad.length === 0;
}

function buildAsset(def, only) {
  if (only && def.name !== only) return;
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  const p0 = def.build(0).part;
  const p1 = def.build(1).part;
  auditPalette(`${def.name}_L0`, p0);
  auditPalette(`${def.name}_L1`, p1);
  const b0 = bounds([p0]);
  console.log(`raw ${def.name}: L0 tris=${p0.tris.length} size=${b0.size.map((v) => v.toFixed(2)).join('x')} | L1 tris=${p1.tris.length} (${(p1.tris.length / p0.tris.length * 100).toFixed(1)}%) size=${bounds([p1]).size.map((v) => v.toFixed(2)).join('x')}`);
  writeProp(raw0, def.name, [p0]);
  writeProp(raw1, def.name, [p1]);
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
  const dev = s0.size.map((v, i) => (((v - def.target[i]) / def.target[i]) * 100).toFixed(1) + '%').join(',');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} target=${def.target.join('x')} dev=[${dev}] min_y=${s0.min[1].toFixed(3)}`);
}

const onlyArg = process.argv.slice(2).find((a) => a.startsWith('--only='));
const only = onlyArg ? onlyArg.slice('--only='.length) : null;
for (const def of ASSETS) buildAsset(def, only);
