// build_wave1_dino.mjs — Wave 1 · Lane W1-M · folder lair_dino (boss DINO_TYRANT, theme lair).
// Deterministic generator for 3 prehistoric lair floor props:
//   lair_dino_ribcage, lair_dino_nest, trophy_dino_tooth
// Authored LOD0 + authored LOD1 per asset, packed through lod.mjs (-noq -kn -km -si 1.0).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');
const REPO = path.resolve(PIPE, '../../..');
const FOLDER = 'lair_dino';
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

// ---------------------------------------------------------------------------
// Palette — bone / linen, weathered stone, moss, timber + root green painted marks
// (all sRGB hex; every colour <= 0.62 saturation, no channel below 0x22 or above 0xF2)
// ---------------------------------------------------------------------------
const C = {
  bone: '#D9C9A8',
  boneAlt: '#DCCFAE',
  boneLight: '#E6D9BD',
  boneDark: '#C2B08D',
  boneShade: '#A49274',
  stain: '#AD9A78',
  horn: '#CDBA96',
  hornTip: '#9E8D6E',
  stone: '#8A8172',
  stoneDark: '#6E6659',
  stoneShadow: '#615A4E',
  stoneLight: '#9C9384',
  moss: '#5D744A',
  mossDark: '#4B5F3C',
  mossLight: '#6F8759',
  timber: '#6B4A32',
  timberDark: '#573B27',
  timberLight: '#83603F',
  twig: '#8E7A5C',
  twigLight: '#A08C6A',
  root: '#6FA347',
  rootDark: '#5C8A3B',
  rootLight: '#82B457',
  earth: '#6A5A46',
  earthDark: '#54463A',
  rope: '#A8926A',
  brass: '#B68B46',
  brassLight: '#C49A54',
  ink: '#3A3F44',
};

// ---------------------------------------------------------------------------
// tiny helpers
// ---------------------------------------------------------------------------
const cone = (p, a, b, r0, r1, color, seg = 5) =>
  p.tube({ points: [a, b], radii: [r0, r1], seg, phase: 45, color });

const h2 = (a, b) => {
  const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return s - Math.floor(s);
};
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));

/** Rotate a whole part in place, then optionally re-ground (min_y=0) and recenter X/Z. */
function warpPart(part, { rot = [0, 0, 0], pivot = [0, 0, 0], ground = true, centerX = false, centerZ = false } = {}) {
  if (rot.some((d) => d !== 0)) {
    const [rx, ry, rz] = rot.map((d) => d * DEG);
    for (const t of part.tris) {
      t.v = t.v.map((q) => {
        let [x, y, z] = [q[0] - pivot[0], q[1] - pivot[1], q[2] - pivot[2]];
        [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
        [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
        [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
        return [x + pivot[0], y + pivot[1], z + pivot[2]];
      });
    }
  }
  const b = bounds([part]);
  const dy = ground ? -b.min[1] : 0;
  const dx = centerX ? -(b.min[0] + b.max[0]) / 2 : 0;
  const dz = centerZ ? -(b.min[2] + b.max[2]) / 2 : 0;
  if (dy || dx || dz) {
    for (const t of part.tris) t.v = t.v.map((q) => [q[0] + dx, q[1] + dy, q[2] + dz]);
  }
}

function mergePart(dst, src) {
  dst.tris.push(...src.tris);
  return dst;
}

/** Ragged hanging cloth outline in XY (top edge at y=0, hangs to -h). */
function ragStripPoly(w, h, r) {
  const pts = [[-w / 2, 0.025], [0, 0.0], [w / 2, 0.02]];
  pts.push([w / 2 + 0.018, -h * 0.34]);
  pts.push([w / 2 - 0.018, -h * 0.66]);
  const n = 4;
  for (let i = 0; i <= n; i += 1) {
    const x = w / 2 - 0.02 - ((w - 0.04) * i) / n;
    let y;
    if (i === 0) y = -h + 0.07;
    else if (i === n) y = -h + 0.05;
    else if (i % 2 === 1) y = -h - 0.06 - r() * 0.08;
    else y = -h + 0.09 + r() * 0.08;
    pts.push([x, y]);
  }
  pts.push([-w / 2 + 0.012, -h * 0.62]);
  pts.push([-w / 2 - 0.012, -h * 0.30]);
  return pts;
}

/** Leaf / feather outline along +X from 0 (quill) to len (tip). */
function featherPoly(len, wid) {
  const pts = [];
  const N = 5;
  for (let i = 0; i <= N; i += 1) {
    const t = i / N;
    const s = Math.pow(Math.sin(Math.PI * clamp(t, 0.04, 0.96)), 0.7);
    pts.push([t * len, wid * s + (i === 2 || i === 4 ? 0.012 : 0)]);
  }
  for (let i = N; i >= 0; i -= 1) {
    const t = i / N;
    const s = Math.pow(Math.sin(Math.PI * clamp(t, 0.04, 0.96)), 0.7);
    pts.push([t * len, -wid * 0.72 * s]);
  }
  return pts;
}

// ===========================================================================
// 1. lair_dino_ribcage — [6.0, 3.8, 1.8] — half-buried prehistoric ribcage arch
// ===========================================================================
const moundCol = ({ c, n }) => {
  if (c[1] > 0.45 && n[1] > 0.15) return C.moss;
  if (c[1] > 0.40 && n[1] > -0.1) return C.mossDark;
  if (c[1] < 0.16) return C.earthDark;
  if (n[1] > 0.4) return C.earth;
  return h2(Math.round(c[0] * 7), Math.round(c[2] * 7)) > 0.5 ? C.earth : C.earthDark;
};

function archCurve({ a, rise, baseY, z, xoff = 0, zbow = 0, n = 9, t0 = 0, t1 = 1, pow = 0.74, rBase = 0.175, rMid = 0.13, rTop = 0.15, snapTip = false, snapBase = false }) {
  const pts = [];
  const radii = [];
  for (let i = 0; i < n; i += 1) {
    const t = t0 + (t1 - t0) * (i / (n - 1));
    const th = Math.PI * t;
    const st = Math.max(0, Math.sin(th));
    pts.push([
      xoff - a * Math.cos(th),
      baseY + rise * Math.pow(st, pow),
      z + zbow * st,
    ]);
    radii.push(rMid + (rBase - rMid) * Math.pow(Math.abs(Math.cos(th)), 1.3) + (rTop - rMid) * Math.pow(st, 5));
  }
  if (snapTip) radii[radii.length - 1] = 0.05;
  if (snapBase) radii[0] = 0.05;
  return { pts, radii };
}

function buildRibcage(lod) {
  const p = new Part('lair_dino_ribcage');
  const r = rng(1101);
  const boneCol = (alt) => ({ c, n }) => {
    if (c[1] < 1.0) return C.stain;
    if (n[2] < -0.3) return C.boneDark;
    if (n[2] > 0.35) return C.boneLight;
    return alt ? C.boneAlt : C.bone;
  };

  // ---- two low earth/stone mounds (rib bases sit inside them) ----
  for (const s of [-1, 1]) {
    const cx = s * 2.30;
    p.ico({
      r: 1, detail: 1, floor: -0.55, at: [cx, 0.232, 0],
      scale: [s > 0 ? 0.60 : 0.57, 0.42, 0.78],
      radius: (d) => 1 + 0.10 * Math.sin(d[0] * 3.1 + s) + 0.07 * Math.cos(d[2] * 4.2 + s * 2) + 0.05 * Math.sin(d[1] * 5 + d[0] * 2),
      color: moundCol,
    });
    if (!lod) {
      // stone outcrops + moss pads on/around each mound
      p.ico({ r: 0.21, detail: 1, floor: -0.12, at: [cx + s * 0.34, 0.13, -0.46], scale: [1.25, 0.85, 1.05], rot: [0, 25 * s, 0], radius: (d) => 0.21 * (1 + 0.16 * Math.sin(d[0] * 5 + d[2] * 4)), color: ({ n }) => (n[1] > 0.4 ? C.mossDark : C.stone) });
      p.ico({ r: 0.18, detail: 1, floor: -0.10, at: [cx - s * 0.22, 0.11, 0.50], scale: [1.3, 0.8, 1.0], rot: [0, 60 + 20 * s, 0], radius: (d) => 0.18 * (1 + 0.15 * Math.sin(d[0] * 6 + d[1] * 3)), color: ({ n }) => (n[1] > 0.5 ? C.moss : h2(Math.round(n[0] * 5), Math.round(n[2] * 5)) > 0.5 ? C.stone : C.stoneDark) });
      p.ico({ r: 0.15, detail: 0, floor: -0.07, at: [cx + s * 0.50, 0.09, 0.28], scale: [1.15, 0.75, 1.0], rot: [0, 15, 0], color: C.stone });
      p.ico({ r: 0.13, detail: 0, floor: -0.07, at: [cx - s * 0.48, 0.08, -0.26], rot: [0, 70, 0], color: C.stoneDark });
      p.ico({ r: 0.15, detail: 0, floor: -0.05, at: [cx + s * 0.46, 0.085, 0.62], scale: [1.2, 0.6, 1.0], color: C.stoneLight });
      p.ico({ r: 0.22, detail: 0, floor: -0.06, at: [cx + s * 0.10, 0.52, -0.36], scale: [1.2, 0.42, 1.05], rot: [0, 20 * s, 0], color: C.moss });
      p.ico({ r: 0.20, detail: 0, floor: -0.05, at: [cx - s * 0.18, 0.45, 0.42], scale: [1.15, 0.4, 1.0], rot: [0, -30 * s, 0], color: C.mossDark });
      p.ico({ r: 0.14, detail: 0, floor: -0.04, at: [cx + s * 0.04, 0.66, 0.04], scale: [1.3, 0.45, 1.1], color: C.mossLight });
    } else {
      p.ico({ r: 0.20, detail: 0, floor: -0.10, at: [cx + s * 0.34, 0.13, -0.44], scale: [1.2, 0.8, 1.0], color: C.stone });
      p.ico({ r: 0.20, detail: 0, floor: -0.06, at: [cx + s * 0.10, 0.52, -0.34], scale: [1.2, 0.42, 1.0], color: C.moss });
    }
  }

  // ---- 6-7 giant curved ribs springing from the two mounds ----
  const baseY = 0.28;
  const ribZ = lod ? [-0.62, -0.42, -0.2, 0.02, 0.24, 0.46, 0.64] : [-0.64, -0.43, -0.22, 0.0, 0.22, 0.43, 0.64];
  const snappedIdx = 2;
  const ribSeg = lod ? 5 : 6;
  ribZ.forEach((z, j) => {
    const a = j === snappedIdx ? 2.37 : 2.26 + 0.045 * Math.sin(j * 1.7);
    const rise = 3.22 + 0.05 * Math.cos(j * 2.1);
    const xoff = 0.045 * Math.sin(j * 1.3 + 0.5);
    const zbow = (j % 2 === 0 ? -0.03 : 0.025);
    const col = boneCol(j % 2 === 1);
    if (j === snappedIdx) {
      // rib snapped shorter: left leg breaks at the left shoulder; right leg is a short stub
      const main = archCurve({ a, rise, baseY, z, xoff, zbow, n: lod ? 4 : 6, t0: 0, t1: 0.34, snapTip: true });
      p.tube({ points: main.pts, radii: main.radii, seg: ribSeg, phase: 45, color: col });
      const tip = main.pts[main.pts.length - 1];
      p.ico({ r: 0.135, detail: 0, at: [tip[0] + 0.02, tip[1] + 0.03, tip[2]], scale: [1.25, 1.2, 0.9], rot: [0, 0, 24], radius: (d) => 0.135 * (1 + 0.3 * Math.sin(d[2] * 6 + d[0] * 3)), color: C.boneShade });
      const stub = archCurve({ a, rise, baseY, z, xoff, zbow, n: lod ? 3 : 4, t0: 0.90, t1: 1.0, snapBase: true });
      p.tube({ points: stub.pts, radii: stub.radii, seg: ribSeg, phase: 45, color: col });
      const st = stub.pts[0];
      p.ico({ r: 0.13, detail: 0, at: [st[0] - 0.02, st[1] + 0.04, st[2]], scale: [1.15, 1.2, 0.88], rot: [0, 0, -28], radius: (d) => 0.13 * (1 + 0.28 * Math.cos(d[2] * 6 + d[0] * 3)), color: C.boneShade });
    } else {
      const arch = archCurve({ a, rise, baseY, z, xoff, zbow, n: lod ? 6 : 9 });
      p.tube({ points: arch.pts, radii: arch.radii, seg: ribSeg, phase: 45, color: col });
    }
  });

  // ---- knuckle joints at the rib bases ----
  ribZ.forEach((z, j) => {
    const a = j === snappedIdx ? 2.37 : 2.26 + 0.045 * Math.sin(j * 1.7);
    const xoff = 0.045 * Math.sin(j * 1.3 + 0.5);
    for (const s of [-1, 1]) {
      const big = !lod && (j === 0 || j === 3 || j === ribZ.length - 1);
      const rad = big ? 0.19 : 0.165;
      p.ico({
        r: rad, detail: big ? 1 : 0,
        at: [xoff + s * (a - 0.03), 0.42, z],
        scale: [1.15, 0.95, 1.05],
        radius: big ? (d) => rad * (1 + 0.14 * Math.sin(d[0] * 4 + d[1] * 5)) : null,
        rot: [0, 14 * j, 0],
        color: ({ n }) => (n[1] > 0.35 ? C.bone : C.boneDark),
      });
    }
  });

  // ---- spine ridge beam along the top ----
  if (!lod) {
    p.tube({
      points: [[0.02, 3.47, -0.86], [0.04, 3.56, -0.62], [0.01, 3.61, -0.36], [0.02, 3.63, -0.12], [0.03, 3.63, 0.12], [0.01, 3.61, 0.36], [0.03, 3.56, 0.62], [0.02, 3.47, 0.86]],
      radii: [0.08, 0.115, 0.15, 0.165, 0.165, 0.15, 0.115, 0.08],
      seg: 6, phase: 45,
      color: ({ c, n }) => (n[1] > 0.25 ? C.boneLight : c[1] < 3.55 ? C.boneDark : C.bone),
    });
    for (let i = 0; i < 6; i += 1) {
      const z = -0.66 + i * 0.264;
      p.ico({ r: 0.085, detail: 0, at: [0.02 + (i % 2 ? 0.03 : -0.03), 3.695, z], scale: [0.95, 1.15, 0.85], rot: [0, 0, i % 2 ? 12 : -12], color: i % 2 ? C.bone : C.boneDark });
    }
  } else {
    p.tube({
      points: [[0.02, 3.48, -0.84], [0.02, 3.63, -0.3], [0.03, 3.63, 0.3], [0.02, 3.48, 0.84]],
      radii: [0.10, 0.15, 0.15, 0.10], seg: 4, phase: 45, color: C.bone,
    });
    for (let i = 0; i < 3; i += 1) {
      p.ico({ r: 0.09, detail: 0, at: [i % 2 ? 0.03 : -0.03, 3.70, -0.5 + i * 0.5], scale: [0.95, 1.15, 0.85], color: i % 2 ? C.bone : C.boneDark });
    }
  }

  // ---- 4 torn cloth strips tied and hanging from ribs ----
  const addStrip = ({ a, rise, xoff, zRib, x, w, h, col, rz, marks, patchCol }) => {
    const cosT = clamp((xoff - x) / a, -1, 1);
    const th = Math.acos(cosT);
    const y = baseY + rise * Math.pow(Math.sin(th), 0.74);
    const tx = a * Math.sin(th);
    const ty = rise * 0.74 * Math.pow(Math.max(Math.sin(th), 0.05), -0.26) * Math.cos(th);
    const ringRz = Math.atan2(-tx, ty) / DEG;
    const zS = zRib - 0.155;
    // strap wrapped around the rib
    if (!lod) {
      p.ring({ R: 0.17, seg: 6, at: [x, y, zRib], rot: [0, 0, ringRz], section: [[-0.026, -0.052], [0.026, -0.052], [0.026, 0.052], [-0.026, 0.052]], color: C.rope });
      p.ico({ r: 0.07, detail: 0, at: [x + 0.02, y - 0.03, zS - 0.025], scale: [1.15, 0.95, 0.9], color: C.rope });
    } else {
      p.box({ size: [0.22, 0.10, 0.30], at: [x, y, zRib], rot: [0, 0, ringRz], color: C.rope });
    }
    // hanging ragged cloth
    p.extrude({
      poly: ragStripPoly(w, h, r), depth: lod ? 0.035 : 0.028,
      at: [x, y - 0.02, zS], rot: [0, 0, rz], color: col,
    });
    // painted clan marks / patches on the front face of the strip
    const zf = zS - 0.03;
    for (const m of marks) {
      p.box({ size: m.size, at: [x + m.dx, y - 0.02 + m.dy, zf - (m.dz ?? 0)], rot: [0, 0, rz + (m.rot ?? 0)], color: m.col });
    }
    if (patchCol) {
      p.box({ size: [0.16, 0.17, 0.024], at: [x + 0.02, y - 0.48, zf + 0.004], rot: [0, 0, rz + 7], color: patchCol });
    }
    // rope tails beside the knot
    if (!lod) {
      cone(p, [x - 0.06, y - 0.07, zS - 0.045], [x - 0.11, y - 0.34, zS - 0.05], 0.024, 0.013, C.rope, 4);
      cone(p, [x + 0.08, y - 0.06, zS - 0.045], [x + 0.14, y - 0.28, zS - 0.045], 0.024, 0.013, C.rope, 4);
    }
  };

  const ribA = (j) => 2.26 + 0.045 * Math.sin(j * 1.7);
  const ribRise = (j) => 3.22 + 0.05 * Math.cos(j * 2.1);
  const ribOff = (j) => 0.045 * Math.sin(j * 1.3 + 0.5);

  // strip 1: linen, long, with root-green band + claw slashes (front rib, right)
  addStrip({
    a: ribA(0), rise: ribRise(0), xoff: ribOff(0), zRib: -0.64, x: 1.44, w: 0.34, h: 1.16, col: C.bone, rz: 4,
    marks: [
      { size: [0.31, 0.125, 0.022], dx: 0, dy: -0.26, col: C.root },
      { size: [0.036, 0.30, 0.022], dx: -0.06, dy: -0.62, rot: 18, col: C.rootDark },
      { size: [0.036, 0.30, 0.022], dx: 0.045, dy: -0.63, rot: 18, col: C.rootDark },
      { size: [0.034, 0.27, 0.022], dx: 0.125, dy: -0.61, rot: 18, col: C.root },
    ],
  });
  // strip 2: timber wool strip with linen patch (front rib, left)
  addStrip({
    a: ribA(0), rise: ribRise(0), xoff: ribOff(0), zRib: -0.64, x: -1.74, w: 0.30, h: 0.94, col: C.timber, rz: -5,
    marks: [{ size: [0.27, 0.06, 0.022], dx: 0, dy: -0.82, col: C.timberDark }],
    patchCol: C.bone,
  });
  // strip 3: root-green strip with linen stripe (centre rib, left)
  addStrip({
    a: ribA(3), rise: ribRise(3), xoff: ribOff(3), zRib: 0.0, x: -0.84, w: 0.33, h: 1.12, col: C.root, rz: -3,
    marks: [
      { size: [0.255, 0.085, 0.022], dx: 0, dy: -0.32, col: C.bone },
      { size: [0.034, 0.25, 0.022], dx: -0.035, dy: -0.74, rot: -16, col: C.rootDark },
      { size: [0.034, 0.25, 0.022], dx: 0.055, dy: -0.75, rot: -16, col: C.rootDark },
    ],
  });
  // strip 4: linen strip with root-green band (rib z=+0.22, right)
  addStrip({
    a: ribA(4), rise: ribRise(4), xoff: ribOff(4), zRib: 0.22, x: 1.28, w: 0.28, h: 0.96, col: C.boneAlt, rz: 5,
    marks: [
      { size: [0.25, 0.11, 0.022], dx: 0, dy: -0.22, col: C.root },
      { size: [0.15, 0.036, 0.022], dx: 0, dy: -0.40, col: C.timberDark },
    ],
  });

  // ---- half-buried horn on the right front mound ----
  p.tube({
    points: [[2.50, 0.16, -0.36], [2.69, 0.30, -0.52], [2.80, 0.60, -0.66], [2.74, 0.92, -0.70]],
    radii: [0.155, 0.125, 0.085, 0.022], seg: lod ? 4 : 6, phase: 45,
    color: ({ c }) => (c[1] > 0.75 ? C.hornTip : c[1] < 0.35 ? C.boneShade : C.horn),
  });
  if (!lod) {
    p.ring({ R: 0.14, seg: 7, at: [2.62, 0.25, -0.47], rot: [-16, 14, -30], section: [[-0.018, -0.03], [0.018, -0.03], [0.018, 0.03], [-0.018, 0.03]], color: C.boneShade });
    p.ring({ R: 0.11, seg: 7, at: [2.755, 0.46, -0.60], rot: [-14, 14, -18], section: [[-0.016, -0.028], [0.016, -0.028], [0.016, 0.028], [-0.016, 0.028]], color: C.boneShade });
    // loose half-buried rib fragment at the left mound
    p.tube({
      points: [[-2.02, 0.10, -0.52], [-1.72, 0.26, -0.62], [-1.40, 0.30, -0.56]],
      radii: [0.075, 0.095, 0.05], seg: 5, phase: 45, color: C.boneDark,
    });
  }

  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 2. lair_dino_nest — [3.0, 1.2, 3.0] — woven branch basin with 5 speckled eggs
// ===========================================================================
const speckCol = (base, dark) => ({ band, side }) => {
  const hv = h2(band + 1.3, side + 2.1);
  if (hv > 0.83) return C.moss;
  if (hv > 0.75) return C.mossDark;
  if (band <= 1) return dark;
  if (band >= 7 && hv > 0.5) return dark;
  return base;
};

/** Egg profile: [[rx, fy] ...] for whole egg, or truncated cup (frac < 1). */
function eggProfile(h, r0, frac = 1) {
  const f = [
    [0, 0], [0.58, 0.035], [0.88, 0.13], [1.0, 0.30], [0.99, 0.48], [0.90, 0.66], [0.70, 0.82], [0.40, 0.94],
  ];
  if (frac < 1) {
    return [[0, 0], [0.58 * r0, 0.035 * h], [0.88 * r0, 0.13 * h], [1.0 * r0, 0.30 * h], [0.95 * r0, frac * h]];
  }
  return [...f.map(([rx, fy]) => [rx * r0, fy * h]), [0, h]];
}

function buildNest(lod) {
  const p = new Part('lair_dino_nest');
  const r = rng(2202);
  const TAU = Math.PI * 2;

  // ---- basin: low earth/moss bowl the eggs rest in ----
  const basinProfile = lod
    ? [[0, 0], [1.24, 0], [1.34, 0.12], [1.32, 0.30], [1.20, 0.44], [0.95, 0.44], [0.70, 0.22], [0, 0.16]]
    : [[0, 0], [1.20, 0], [1.30, 0.08], [1.35, 0.22], [1.31, 0.36], [1.21, 0.44], [1.04, 0.44], [0.88, 0.32], [0.64, 0.20], [0, 0.16]];
  p.lathe({
    profile: basinProfile, seg: lod ? 8 : 14, phase: 8, scale: [1.0, 1.0, 0.97],
    color: ({ band, side }) => {
      const hv = h2(band * 1.7 + 0.4, side + 1.1);
      if (band === 0) return C.earthDark;
      if (band === 1) return hv > 0.6 ? C.earth : C.earthDark;
      if (band === 2) return hv > 0.5 ? C.earth : C.earthDark;
      if (band === 3) return hv > 0.6 ? C.earth : C.mossDark;
      if (band === 4) return hv > 0.65 ? C.moss : C.mossDark;
      if (band === 5) return hv > 0.5 ? C.mossDark : C.moss;
      if (band === 6) return hv > 0.6 ? C.moss : C.mossDark;
      return hv > 0.5 ? C.mossDark : C.moss;
    },
  });

  // ---- front dip at the front-right so the cracked egg reads from the front (-Z) ----
  const angDiff = (a) => { let d = a + 1.15; while (d > Math.PI) d -= TAU; while (d < -Math.PI) d += TAU; return d; };
  const frontDip = (a) => 1 - 0.42 * Math.exp(-(angDiff(a) * angDiff(a)) / 0.42);
  const backBoost = (a, y) => (Math.sin(a) > 0 ? 0.24 * Math.pow(Math.sin(a), 2) * Math.min(1, y / 0.4) : 0);

  // ---- woven sticks around the ring wall (3 layers, raised at the back) ----
  const stickCols = [C.timber, C.twig, C.timberDark, C.timberLight, C.twigLight, C.twig, C.timber, C.twigLight];
  const stickN = lod ? 14 : 22;
  for (let i = 0; i < stickN; i += 1) {
    const a = (i / stickN) * TAU + (r() - 0.5) * 0.14;
    const layer = i % 3;
    const span = layer === 2 ? 0.27 : 0.31;
    const yBase = [0.17, 0.36, 0.56][layer] + (r() - 0.5) * 0.045;
    const R = layer === 2 ? 1.17 : [1.25, 1.28, 1.22][layer];
    const a1 = a - span + (r() - 0.5) * 0.06;
    const a2 = a + span + (r() - 0.5) * 0.06;
    const dip = 0.30 + 0.70 * frontDip(a);
    const y1 = (yBase + (r() - 0.5) * 0.10) * dip + backBoost(a1, yBase);
    const y2 = (yBase + (r() - 0.5) * 0.10) * dip + backBoost(a2, yBase);
    const r1 = 0.055 + r() * 0.024;
    const pt = (aa, yy, rr) => [rr * Math.cos(aa), yy, rr * Math.sin(aa) * 0.97];
    const p1 = pt(a1, y1, R + (r() - 0.5) * 0.05);
    const p2 = pt(a2, y2, R + (r() - 0.5) * 0.05);
    const col = stickCols[i % stickCols.length];
    if (!lod && i % 3 === 1) {
      const am = a + (r() - 0.5) * 0.08;
      const pm = pt(am, (y1 + y2) / 2, R + 0.085 + r() * 0.04);
      p.tube({ points: [p1, pm, p2], radii: [r1 * 0.9, r1, r1 * 0.85], seg: 5, phase: 45, color: col });
    } else {
      p.tube({ points: [p1, p2], radii: [r1 * 0.9, r1 * 0.82], seg: lod ? 4 : 5, phase: 45, color: col });
    }
  }

  // ---- thick branch arcs wrapping the wall to give the basin solid mass ----
  const arcN = lod ? 4 : 6;
  const arcCols = [C.timberDark, C.timber, C.twig, C.timberLight];
  for (let i = 0; i < arcN; i += 1) {
    const a0 = (i / arcN) * TAU + 0.2;
    const R = i % 2 ? 1.22 : 1.28;
    const span = 0.66;
    const mid = a0 + span / 2;
    const a1 = a0 + span;
    const y0 = (i % 2 ? 0.40 : 0.20) * (0.30 + 0.70 * Math.min(frontDip(a0), frontDip(a1)));
    const boost = backBoost(mid, 0.36);
    if (lod) {
      p.tube({
        points: [[R * Math.cos(a0), y0, R * Math.sin(a0) * 0.97], [R * Math.cos(a1), y0, R * Math.sin(a1) * 0.97]],
        radii: 0.10, seg: 4, phase: 45, color: arcCols[i % arcCols.length],
      });
    } else {
      p.tube({
        points: [
          [R * Math.cos(a0), y0, R * Math.sin(a0) * 0.97],
          [(R + 0.05) * Math.cos(mid), y0 + boost, (R + 0.05) * Math.sin(mid) * 0.97],
          [R * Math.cos(a1), y0, R * Math.sin(a1) * 0.97],
        ],
        radii: [0.09, 0.11, 0.085], seg: 6, phase: 45, color: arcCols[i % arcCols.length],
      });
    }
  }
  // high back-rim arcs weaving the raised back wall between the upright branches
  const backArcs = lod ? [[74, 40, 0.80, 1.08]] : [[62, 30, 0.70, 1.12], [96, 32, 0.82, 1.07], [132, 26, 0.68, 1.13]];
  backArcs.forEach(([adeg, spanD, yy, RR], i) => {
    const a0 = adeg * DEG, a2 = (adeg + spanD) * DEG, am = (a0 + a2) / 2;
    if (lod) {
      p.tube({ points: [[RR * Math.cos(a0), yy, RR * Math.sin(a0) * 0.97], [RR * Math.cos(a2), yy, RR * Math.sin(a2) * 0.97]], radii: 0.07, seg: 4, phase: 45, color: i % 2 ? C.twig : C.timber });
    } else {
      p.tube({
        points: [
          [RR * Math.cos(a0), yy, RR * Math.sin(a0) * 0.97],
          [(RR + 0.04) * Math.cos(am), yy + 0.05, (RR + 0.04) * Math.sin(am) * 0.97],
          [RR * Math.cos(a2), yy - 0.035, RR * Math.sin(a2) * 0.97],
        ],
        radii: [0.058, 0.07, 0.052], seg: 6, phase: 45, color: i % 2 ? C.twigLight : C.timberLight,
      });
    }
  });

  // ---- tall curved woven branches at the back, leaning inward (top ~1.16 m) ----
  const uprights = lod
    ? [[74, 1.10, 0.055, 0.05], [112, 1.08, 0.05, -0.05]]
    : [[64, 1.06, 0.062, 0.07], [92, 1.15, 0.066, 0.0], [120, 1.10, 0.06, -0.06]];
  for (const [deg, topY, rr, sway] of uprights) {
    const a = deg * DEG;
    const dx = Math.cos(a), dz = Math.sin(a);
    const pts = [
      [dx * 1.32, 0.10, dz * 1.30],
      [dx * 1.34, 0.50, dz * 1.32],
      [dx * 1.18 + sway, 0.86, dz * 1.16],
      [dx * 0.94 + sway * 2.2, topY, dz * 0.92],
    ];
    p.tube({ points: pts, radii: [rr, rr * 0.95, rr * 0.78, rr * 0.5], seg: lod ? 4 : 6, phase: 45, color: deg % 2 ? C.twig : C.timberLight });
  }

  // ---- moss lining clumps (inside floor + rim + outer base) ----
  const mossClumps = lod
    ? [
      [-0.16, 0.23, 0.26, 0.26, C.moss], [-0.72, 0.22, 0.52, 0.24, C.mossDark], [0.66, 0.23, 0.22, 0.24, C.moss],
      [0.10, 0.86, 1.08, 0.21, C.mossDark], [-1.18, 0.20, -0.42, 0.18, C.mossLight],
    ]
    : [
      [-0.16, 0.23, 0.26, 0.26, C.moss, 1], [-0.72, 0.22, 0.52, 0.24, C.mossDark, 0], [0.66, 0.23, 0.22, 0.24, C.moss, 0],
      [-0.08, 0.22, -0.24, 0.20, C.mossDark, 0], [0.70, 0.22, -0.46, 0.20, C.mossDark, 0], [0.52, 0.22, 0.68, 0.20, C.moss, 0],
      [0.10, 0.87, 1.08, 0.21, C.mossDark, 1], [-0.72, 0.80, 0.82, 0.18, C.moss, 0],
      [-0.62, 0.62, -1.06, 0.17, C.moss, 0], [0.95, 0.66, 0.60, 0.18, C.mossDark, 0],
      [-1.18, 0.20, -0.42, 0.18, C.mossLight, 0], [1.15, 0.19, 0.50, 0.18, C.mossDark, 0],
    ];
  for (const [x, y, z, rad, col, det] of mossClumps) {
    p.ico({ r: rad, detail: det ?? 0, floor: -(rad * 0.42), at: [x, y, z], scale: [1.15, 0.42, 1.05], rot: [0, (x * 97 + z * 53) % 180, 0], color: col });
  }

  // ---- 5 big speckled eggs (4 whole + 1 cracked open at the dipped front-right) ----
  const eggList = [
    { x: -0.52, y: 0.155, z: 0.16, h: 0.56, r0: 0.205, rot: [9, 15, 7], base: C.bone, dark: C.boneDark },
    { x: 0.28, y: 0.155, z: 0.50, h: 0.60, r0: 0.21, rot: [-8, 70, -9], base: C.boneAlt, dark: C.boneDark },
    { x: 0.62, y: 0.155, z: 0.0, h: 0.48, r0: 0.195, rot: [11, 130, 15], base: C.bone, dark: C.boneDark },
    { x: -0.30, y: 0.155, z: -0.46, h: 0.52, r0: 0.20, rot: [-13, 200, 5], base: C.boneAlt, dark: C.boneDark },
  ];
  for (const e of eggList) {
    p.lathe({
      profile: eggProfile(e.h, e.r0), seg: lod ? 7 : 9, phase: 12, at: [e.x, e.y, e.z], rot: e.rot,
      color: speckCol(e.base, e.dark),
    });
  }
  // cracked egg (5th): bottom cup on a moss cushion, dark hollow rim, jagged shell shards
  const cx = 0.28, cz = -0.42, cH = 0.55, cR = 0.20, cBase = 0.215, cTilt = [-20, 22, -8];
  p.ico({ r: 0.24, detail: 0, at: [cx, cBase - 0.01, cz], scale: [1.08, 0.34, 1.04], color: C.mossDark });
  p.lathe({
    profile: eggProfile(cH, cR, 0.48), seg: lod ? 7 : 9, phase: 12, at: [cx, cBase, cz], rot: cTilt,
    color: ({ band, side }) => {
      if (band >= 4) return C.earthDark; // flat broken rim reads as the dark hollow
      const hv = h2(band + 3.1, side + 0.7);
      return hv > 0.83 ? C.moss : hv > 0.74 ? C.mossDark : C.bone;
    },
  });
  const rimY = cBase + cH * 0.455;
  const rimShards = lod ? 3 : 5;
  for (let i = 0; i < rimShards; i += 1) {
    const a = (i / rimShards) * TAU + 0.35;
    const rr = cR * 0.93;
    const sx = cx + Math.sin(a) * rr, sz = cz + Math.cos(a) * rr;
    const up = 0.09 + (i % 2) * 0.06;
    p.extrude({
      poly: [[-0.085, 0], [0.01, up], [0.09, 0.02]],
      depth: 0.03, at: [sx, rimY, sz],
      rot: [0, (a / DEG) + 90, (i - 2) * 4],
      color: i % 2 ? C.bone : C.boneLight,
    });
  }
  // shell shards beside the cracked egg, on the nest floor
  const floorShards = lod
    ? [[0.02, 0.215, -0.66, 40, 0.95], [0.54, 0.225, -0.36, 160, 0.9]]
    : [[0.02, 0.205, -0.66, 35, 1.0], [0.54, 0.22, -0.34, 150, 0.95], [0.52, 0.27, -0.68, 250, 0.85]];
  for (const [sx, sy, sz, yaw, sc] of floorShards) {
    p.extrude({
      poly: [[-0.11, -0.03], [-0.05, 0.07], [0.06, 0.075], [0.13, 0.0], [0.08, -0.07], [-0.03, -0.075]].map(([a, b]) => [a * sc, b * sc]),
      depth: 0.03, bevel: 0.008, at: [sx, sy, sz], rot: [12 - (yaw % 20), yaw, 6],
      color: ({ n }) => (Math.abs(n[1]) > 0.6 ? C.boneLight : C.bone),
    });
  }

  // ---- 2 small speckled feathers ----
  const feathers = lod
    ? [{ x: -1.0, y: 0.65, z: -1.0, yaw: 215, tilt: -10, len: 0.46 }]
    : [{ x: -1.0, y: 0.65, z: -1.0, yaw: 215, tilt: -10, len: 0.5 }, { x: -0.84, y: 0.80, z: 0.66, yaw: 200, tilt: -6, len: 0.44 }];
  for (const f of feathers) {
    const fp = new Part('feather');
    fp.extrude({
      poly: featherPoly(f.len, 0.085), depth: 0.022, bevel: 0.004,
      rot: [-80 + f.tilt, 0, 0],
      color: ({ c }) => (c[0] > f.len * 0.68 ? C.root : c[0] > f.len * 0.36 ? C.boneLight : C.bone),
    });
    fp.tube({ points: [[-0.03, 0.014, 0], [f.len + 0.02, 0.014, 0]], radii: [0.014, 0.006], seg: 4, phase: 45, color: C.boneShade });
    fp.tube({ points: [[-0.03, 0.014, 0], [-0.08, 0.014, 0]], radii: [0.015, 0.008], seg: 4, phase: 45, color: C.timber });
    const ry = f.yaw * DEG;
    for (const t of fp.tris) {
      t.v = t.v.map((q) => {
        const [x, z] = [q[0] * Math.cos(ry) + q[2] * Math.sin(ry), -q[0] * Math.sin(ry) + q[2] * Math.cos(ry)];
        return [x + f.x, q[1] + f.y, z + f.z];
      });
    }
    mergePart(p, fp);
  }

  // ---- outer twigs and stones on the ground ----
  const twigN = lod ? 4 : 8;
  for (let i = 0; i < twigN; i += 1) {
    const a = (i / twigN) * TAU + 0.42 + (r() - 0.5) * 0.2;
    const rad = 1.34 + r() * 0.08;
    const len = 0.28 + r() * 0.12;
    const tang = a + 1.2 + (r() - 0.5) * 0.6;
    const x0 = Math.cos(a) * rad, z0 = Math.sin(a) * rad * 0.97;
    const x1 = x0 + Math.cos(tang) * len, z1 = z0 + Math.sin(tang) * len;
    const mid = [(x0 + x1) / 2 + 0.03 * Math.cos(a), 0.05 + r() * 0.03, (z0 + z1) / 2 + 0.03 * Math.sin(a)];
    if (!lod) p.tube({ points: [[x0, 0.045, z0], mid, [x1, 0.04, z1]], radii: [0.032, 0.036, 0.022], seg: 4, phase: 45, color: i % 2 ? C.twig : C.timberDark });
    else p.tube({ points: [[x0, 0.045, z0], [x1, 0.04, z1]], radii: [0.032, 0.022], seg: 4, phase: 45, color: i % 2 ? C.twig : C.timber });
  }
  const stones = lod
    ? [[1.38, -0.34, 0.13, C.stone, 0], [-1.30, 0.48, 0.15, C.stoneDark, 0], [0.28, 1.40, 0.14, C.stoneLight, 0], [-0.62, -1.34, 0.12, C.stone, 0]]
    : [[1.38, -0.34, 0.14, C.stone, 1], [-1.30, 0.48, 0.15, C.stoneDark, 1], [0.28, 1.40, 0.14, C.stoneLight, 0], [-0.62, -1.32, 0.13, C.stone, 0],
      [1.06, 0.86, 0.12, C.stoneDark, 0], [-1.10, -0.88, 0.13, C.moss, 0], [0.78, -1.24, 0.11, C.stoneLight, 0], [-1.42, -0.14, 0.11, C.stoneDark, 0]];
  for (const [x, z, rad, col, det] of stones) {
    p.ico({
      r: rad, detail: det, floor: -rad * 0.45, at: [x, rad * 0.45, z], scale: [1.2, 0.72, 1.05], rot: [0, x * 61 + z * 43, 0],
      radius: (d) => rad * (1 + 0.12 * Math.sin(d[0] * 5 + d[2] * 3)), color: col,
    });
  }

  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: true };
}

// ===========================================================================
// 3. trophy_dino_tooth — [0.7, 1.3, 0.6] — curved fang lashed to posts on a plinth
// ===========================================================================
function buildTooth(lod) {
  const p = new Part('trophy_dino_tooth');

  // ---- stone plinth (two stepped chipped slabs, darker stone for contrast) ----
  p.box({
    size: [0.66, 0.14, 0.56], at: [0, 0.07, 0], bevel: lod ? 0 : 0.028,
    color: ({ n }) => (n[1] > 0.6 ? C.stone : n[1] < -0.6 ? C.earthDark : C.stoneShadow),
  });
  p.box({
    size: [0.56, 0.10, 0.46], at: [0.008, 0.19, 0.0], bevel: lod ? 0 : 0.022, rot: [0, 0, 1.2],
    color: ({ n }) => (n[1] > 0.6 ? C.stone : n[1] < -0.6 ? C.earthDark : C.stoneDark),
  });
  if (!lod) {
    // moss creeping over the plinth corners + chipped stone rubble at the base
    p.ico({ r: 0.09, detail: 0, at: [-0.27, 0.135, -0.22], scale: [1.3, 0.45, 1.1], rot: [0, 30, 0], color: C.moss });
    p.ico({ r: 0.075, detail: 0, at: [0.25, 0.20, 0.18], scale: [1.4, 0.4, 1.0], rot: [0, 70, 0], color: C.mossDark });
  }
  const rubble = lod
    ? [[-0.27, 0.05, -0.23, 0.06, C.stoneDark], [0.28, 0.045, 0.21, 0.058, C.stone], [0.27, 0.05, -0.23, 0.055, C.stoneLight]]
    : [[-0.27, 0.05, -0.23, 0.06, C.stoneDark], [0.28, 0.045, 0.21, 0.058, C.stone], [0.27, 0.05, -0.23, 0.055, C.stoneLight], [-0.26, 0.04, 0.22, 0.052, C.stone]];
  for (const [x, y, z, rad, col] of rubble) {
    p.ico({ r: rad, detail: 0, floor: -rad * 0.5, at: [x, y, z], scale: [1.25, 0.8, 1.0], rot: [0, x * 200 + z * 90, 0], color: col });
  }

  // ---- two timber posts on the plinth (slight lean, staggered) ----
  const postL = [-0.235, 0.24, 0.0];
  const postR = [0.245, 0.24, 0.0];
  p.box({ size: [0.086, 0.56, 0.086], at: [postL[0], 0.52, postL[2]], bevel: lod ? 0 : 0.012, rot: [0, 0, -2.5], color: ({ n }) => (n[2] < -0.5 ? C.timber : C.timberDark) });
  p.box({ size: [0.086, 0.56, 0.086], at: [postR[0], 0.52, postR[2]], bevel: lod ? 0 : 0.012, rot: [0, 0, 3.0], color: ({ n }) => (n[2] < -0.5 ? C.timber : C.timberDark) });
  // post tops: carved wedge caps
  p.ico({ r: 0.052, detail: 0, at: [postL[0] - 0.025, 0.80, 0], scale: [1.15, 0.85, 1.1], color: C.timberDark });
  p.ico({ r: 0.052, detail: 0, at: [postR[0] + 0.03, 0.80, 0], scale: [1.15, 0.85, 1.1], color: C.timberDark });
  // rope wraps around each post
  for (const [px, py] of [[postL[0] - 0.012, 0.70], [postL[0] - 0.022, 0.54], [postR[0] + 0.014, 0.72], [postR[0] + 0.024, 0.55]]) {
    p.tube({ points: [[px, py - 0.028, 0], [px, py + 0.028, 0]], radii: 0.066, seg: lod ? 5 : 6, phase: 45, color: C.rope });
  }

  // ---- big curved fang (bone/linen, root knob, hairline grooves, painted root-green band) ----
  const fangPts = lod
    ? [[-0.05, 0.31, 0.045], [-0.095, 0.56, 0.01], [-0.085, 0.82, -0.06], [0.0, 1.06, -0.155], [0.085, 1.285, -0.26]]
    : [[-0.045, 0.29, 0.05], [-0.072, 0.42, 0.04], [-0.095, 0.58, 0.02], [-0.10, 0.74, -0.01], [-0.082, 0.90, -0.055], [-0.04, 1.05, -0.12], [0.02, 1.18, -0.20], [0.085, 1.285, -0.26]];
  const fangRad = lod
    ? [0.125, 0.122, 0.097, 0.062, 0.014]
    : [0.12, 0.138, 0.13, 0.112, 0.09, 0.064, 0.036, 0.012];
  p.tube({
    points: fangPts, radii: fangRad, seg: lod ? 6 : 8, phase: 20,
    color: ({ c, n }) => {
      if (c[1] > 1.10) return C.boneLight;
      if (n[2] < -0.35) return C.boneDark;
      if (n[2] > 0.4) return C.horn;
      return c[1] < 0.48 ? C.boneShade : C.bone;
    },
  });
  // fang axis interpolation helper
  const fangAt = (y) => {
    for (let i = 0; i + 1 < fangPts.length; i += 1) {
      const a = fangPts[i], b = fangPts[i + 1];
      if (y >= a[1] && y <= b[1]) {
        const t = (y - a[1]) / (b[1] - a[1]);
        return { x: a[0] + (b[0] - a[0]) * t, z: a[2] + (b[2] - a[2]) * t, rad: fangRad[i] + (fangRad[i + 1] - fangRad[i]) * t };
      }
    }
    return { x: 0, z: 0, rad: 0.05 };
  };
  // root knob bulb at the base
  p.ico({
    r: 0.15, detail: lod ? 0 : 1, at: [-0.05, 0.335, 0.045], scale: [1.15, 0.82, 1.0],
    radius: lod ? null : (d) => 0.15 * (1 + 0.10 * Math.sin(d[0] * 4 + d[2] * 3)),
    color: ({ n }) => (n[1] > 0.4 ? C.bone : C.boneShade),
  });
  // painted root-green band hugging the fang curve
  const bandYs = lod ? [0.51, 0.63] : [0.46, 0.545, 0.63];
  const bandPts = bandYs.map((y) => {
    const g = fangAt(y);
    return [g.x, y, g.z];
  });
  const bandRads = bandYs.map((y) => fangAt(y).rad + 0.011);
  p.tube({ points: bandPts, radii: bandRads, seg: lod ? 6 : 8, phase: 20, color: C.root });
  // zigzag clan fang-marks painted dark green on the band front + linen tick on the side
  const bm = fangAt(0.545);
  const bfz = bm.z - bm.rad - 0.016;
  const zig = lod ? [[-0.02, 22], [0.025, -22]] : [[-0.04, -24], [0.0, 24], [0.04, -24]];
  for (const [dx, rz] of zig) {
    p.box({ size: [0.026, 0.095, 0.024], at: [bm.x + dx, 0.545, bfz], rot: [0, 0, rz], color: C.rootDark });
  }
  p.box({ size: [0.024, 0.11, 0.04], at: [bm.x - bm.rad - 0.008, 0.545, bm.z], rot: [0, 0, 0], color: C.bone });

  // two hairline growth grooves (thin dark rings hugging the fang)
  const grooveYs = lod ? [0.90] : [0.86, 1.08];
  for (const gy of grooveYs) {
    const g = fangAt(gy);
    const next = fangAt(gy + 0.02);
    const tiltZ = Math.atan2(-(next.x - g.x), 0.02) / DEG;
    const tiltX = Math.atan2(next.z - g.z, 0.02) / DEG;
    p.ring({
      R: g.rad + 0.004, seg: lod ? 6 : 10, at: [g.x, gy, g.z], rot: [tiltX, 0, tiltZ],
      section: [[-0.008, -0.011], [0.008, -0.011], [0.008, 0.011], [-0.008, 0.011]],
      color: C.earthDark,
    });
  }

  // ---- rope lashings: crossed X wraps around fang and both posts ----
  const ropeWrap = (a, m, b) => p.tube({ points: [a, m, b], radii: [0.021, 0.024, 0.021], seg: lod ? 4 : 5, phase: 45, color: C.rope });
  const gfHi = fangAt(0.60), gfLo = fangAt(0.525);
  // front X
  ropeWrap([-0.255, 0.56, -0.06], [gfHi.x, 0.60, gfHi.z - gfHi.rad - 0.01], [0.262, 0.655, -0.06]);
  ropeWrap([-0.253, 0.675, -0.06], [gfLo.x, 0.525, gfLo.z - gfLo.rad - 0.012], [0.263, 0.565, -0.06]);
  if (!lod) {
    const gb1 = fangAt(0.59), gb2 = fangAt(0.53);
    ropeWrap([-0.258, 0.61, 0.06], [gb1.x, 0.59, gb1.z + gb1.rad + 0.01], [0.26, 0.63, 0.06]);
    ropeWrap([-0.258, 0.645, 0.06], [gb2.x, 0.53, gb2.z + gb2.rad + 0.01], [0.264, 0.57, 0.06]);
  }
  // rope knot on the front lashing with two hanging tails
  p.ico({ r: 0.042, detail: 0, at: [gfHi.x - 0.01, 0.565, gfHi.z - gfHi.rad - 0.03], scale: [1.15, 0.95, 0.85], color: C.rope });
  if (!lod) {
    p.tube({ points: [[gfHi.x - 0.02, 0.555, gfHi.z - 0.175], [-0.095, 0.45, -0.185], [-0.075, 0.36, -0.18]], radii: [0.02, 0.017, 0.011], seg: 4, phase: 45, color: C.rope });
    p.tube({ points: [[gfHi.x + 0.01, 0.555, gfHi.z - 0.175], [0.03, 0.46, -0.18], [0.01, 0.38, -0.175]], radii: [0.02, 0.017, 0.011], seg: 4, phase: 45, color: C.rope });
  }

  // ---- aged brass plaque on the plinth front with a fang pictogram ----
  p.box({
    size: [0.32, 0.125, 0.03], at: [0, 0.085, -0.286], bevel: lod ? 0 : 0.008,
    color: ({ n }) => (n[2] < -0.5 ? C.brass : C.brassLight),
  });
  for (const sx of [-0.125, 0.125]) {
    if (lod && sx < 0) continue;
    p.ico({ r: 0.014, detail: 0, at: [sx, 0.085, -0.305], scale: [1, 1, 0.6], color: C.ink });
  }
  // pictogram: curved fang + two claw ticks (an abstract mark, never letters)
  p.tube({
    points: [[-0.04, 0.042, -0.308], [-0.022, 0.082, -0.31], [0.018, 0.116, -0.308], [0.064, 0.132, -0.304]],
    radii: [0.024, 0.021, 0.014, 0.005], seg: 4, phase: 45, color: C.ink,
  });
  p.box({ size: [0.026, 0.05, 0.014], at: [-0.095, 0.105, -0.306], rot: [0, 0, 22], color: C.ink });
  if (!lod) p.box({ size: [0.026, 0.04, 0.014], at: [-0.07, 0.07, -0.306], rot: [0, 0, 22], color: C.ink });

  // ---- small claw-like shards at the base of the fang on the plinth top ----
  const claws = lod
    ? [[-0.17, 0.255, -0.13, -0.24, 0.275, -0.24, 0.042], [0.15, 0.255, 0.14, 0.22, 0.275, 0.24, 0.038]]
    : [[-0.17, 0.255, -0.13, -0.25, 0.285, -0.25, 0.048], [0.15, 0.255, 0.14, 0.22, 0.285, 0.25, 0.044],
      [-0.16, 0.255, 0.16, -0.24, 0.275, 0.25, 0.038], [0.15, 0.255, -0.15, 0.235, 0.27, -0.24, 0.036]];
  for (const [x0, y0, z0, x1, y1, z1, rad] of claws) {
    const mx = (x0 + x1) / 2 + (z0 > 0 ? -0.02 : 0.02), mz = (z0 + z1) / 2;
    p.tube({
      points: [[x0, y0, z0], [mx, (y0 + y1) / 2 + 0.035, mz], [x1, y1, z1]],
      radii: [rad, rad * 0.62, 0.006], seg: lod ? 4 : 5, phase: 45,
      color: ({ c }) => (c[1] > 0.275 ? C.bone : C.boneShade),
    });
  }

  warpPart(p, { ground: true, centerX: true, centerZ: true });
  return { part: p, solid: false };
}

// ===========================================================================
// build + pack + sidecar
// ===========================================================================
function pack(rawFile, outDir, idOut, ratio = 1.0) {
  execFileSync(process.execPath, [
    path.join(PIPE, 'lod.mjs'), '--in', rawFile, '--out-dir', outDir, '--id', idOut, '--ratios', String(ratio),
  ], { stdio: ['ignore', 'ignore', 'inherit'] });
}

function worldStats(file) {
  const { json } = readGlb(file);
  const nodes = json.nodes ?? [];
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children ?? []).forEach((c) => { parent[c] = i; }));
  const off = (i) => { const t = [0, 0, 0]; for (let k = i; k >= 0; k = parent[k]) { const v = nodes[k].translation ?? [0, 0, 0]; t[0] += v[0]; t[1] += v[1]; t[2] += v[2]; } return t; };
  let tris = 0;
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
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

const META = {
  wave: 1,
  lane: 'W1-M',
  tags: ['lair', 'dino'],
  boss: 'DINO_TYRANT',
  theme: 'lair',
};
// order is the network id (append only)
const ASSETS = [
  {
    name: 'lair_dino_ribcage',
    place: 'floor',
    solid: true,
    parts: buildRibcage,
    meta: { ...META, aether_use: 'Half-buried six-metre dinosaur ribcage arch that marks the Dino Tyrant lair entrance.' },
  },
  {
    name: 'lair_dino_nest',
    place: 'floor',
    solid: true,
    parts: buildNest,
    meta: { ...META, aether_use: 'Woven branch nest basin with five speckled dinosaur eggs, one cracked open.' },
  },
  {
    name: 'trophy_dino_tooth',
    place: 'floor',
    solid: false,
    parts: buildTooth,
    meta: { ...META, aether_use: 'Curved dinosaur fang trophy lashed with rope to two timber posts on a stone plinth.' },
  },
];

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, [def.parts(false).part]);
  writeProp(raw1, def.name, [def.parts(true).part]);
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
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)} min=[${s0.min.map((v) => v.toFixed(2)).join(',')}] max=[${s0.max.map((v) => v.toFixed(2)).join(',')}]`);
}

for (const def of ASSETS) buildAsset(def);
