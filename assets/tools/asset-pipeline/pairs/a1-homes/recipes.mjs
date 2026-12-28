// recipes.mjs — six Wave 1 house recipes for Pair A (Homes). Each entry is one placeable building:
// blocks (2 m MegaKit panel bays), levels, roof, gables, doors, chimneys, clutter, damage points and
// per-house extras (shape steps Qwen may restyle) + palette overrides (material steps Qwen may restyle).
import { hex, eulerBasis, LOD } from '../../gate/lib_gate.mjs';
import { addBox, addBeam, addSpike, addBlob, addGlassPane, addFence, addLathe, addStone, roofSurfaceY, ctx, isLod1, P, scalec, mixc } from './homes_lib.mjs';

const T = {
  // token shortcuts: MegaKit panel names are `Wall_<token>`
  pS: 'Plaster_Straight', pB: 'Plaster_Straight_Base', pWW: 'Plaster_Window_Wide_Round', pWT: 'Plaster_Window_Thin_Round',
  pD: 'Plaster_Door_Round', pWG: 'Plaster_WoodGrid',
  bS: 'UnevenBrick_Straight', bWW: 'UnevenBrick_Window_Wide_Round', bWT: 'UnevenBrick_Window_Thin_Round', bD: 'UnevenBrick_Door_Round',
};

/** Small timber lean-to roof against a side wall ('right' or 'left'), with two posts and a plank roof. */
function addLeanTo(mesh, rnd, { side = 'right', z0, z1, depth = 1.05, yWall = 2.6, yPost = 2.2, planks = true, fill = null } = {}) {
  const { halfW } = ctx();
  const sx = side === 'right' ? 1 : -1;
  const xw = sx * halfW, xo = sx * (halfW + depth);
  const px = sx * (halfW + depth - 0.08);
  const timber = () => P.timber, dark = () => P.timberDark;
  for (const z of [z0, z1]) {
    addBox(mesh, { center: [px, yPost / 2, z], size: [0.14, yPost, 0.14], bevel: 0.022, color: timber() });
    addBox(mesh, { center: [sx * (halfW + 0.04), yWall - 0.02, z], size: [0.12, 0.12, 0.16], bevel: 0.02, color: dark() });
    addBeam(mesh, { from: [sx * (halfW + 0.02), yWall, z], to: [px, yPost + 0.02, z], width: 0.09, height: 0.11, bevel: 0.018, color: timber(), up: [0, 0, 1] });
  }
  addBeam(mesh, { from: [px, yPost - 0.02, z0], to: [px, yPost - 0.02, z1], width: 0.1, height: 0.12, bevel: 0.018, color: dark() });
  // fascia board at the low eave + ledger at the wall give the plank roof real edges (not a bare plane)
  addBeam(mesh, { from: [px, yPost + 0.1, z0 - 0.06], to: [px, yPost + 0.1, z1 + 0.06], width: 0.06, height: 0.16, bevel: 0, color: dark() });
  addBeam(mesh, { from: [sx * (halfW + 0.03), yWall + 0.06, z0 - 0.06], to: [sx * (halfW + 0.03), yWall + 0.06, z1 + 0.06], width: 0.07, height: 0.14, bevel: 0, color: dark() });
  if (planks) {
    const n = Math.max(2, Math.round(depth / 0.26));
    const len = Math.abs(z1 - z0) + 0.35;
    const slope = Math.atan2(yWall - yPost, depth);
    for (let i = 0; i < n; i += 1) {
      const t = (i + 0.5) / n;
      const x = sx * (halfW + depth * t);
      const y = yPost + (yWall - yPost) * t + 0.09;
      const c = i % 2 ? P.plankPale : P.timberLight;
      addBox(mesh, { center: [x, y, (z0 + z1) / 2], size: [depth / n + 0.02, 0.055, len], bevel: 0, color: scalec(c, 0.92 + 0.12 * ((i * 7) % 3) / 2), basis: eulerBasis([0, 0, sx * slope * 180 / Math.PI]) });
    }
  }
  if (fill) fill(sx, px);
}

// ── shared extras ────────────────────────────────────────────────────────────────────────────
function addSign(mesh, rnd, x, y, z, color) {
  // wall-mounted hanging sign bracket on the +Z front wall
  addBeam(mesh, { from: [x, y, z], to: [x, y + 0.12, z + 0.82], width: 0.055, height: 0.07, bevel: 0.012, color: P.iron });
  addBeam(mesh, { from: [x, y - 0.42, z], to: [x, y + 0.04, z + 0.62], width: 0.04, height: 0.05, bevel: 0.01, color: P.iron });
  addBox(mesh, { center: [x, y - 0.22, z + 0.58], size: [0.05, 0.44, 0.64], bevel: 0.03, color: color ?? P.clothBlue });
  addBox(mesh, { center: [x, y - 0.22, z + 0.58], size: [0.065, 0.08, 0.68], bevel: 0.02, color: P.iron });
  addBox(mesh, { center: [x, y - 0.22, z + 0.58], size: [0.06, 0.34, 0.1], bevel: 0.015, color: scalec(color ?? P.clothBlue, 0.7) });
}

function addBanner(mesh, rnd, x, z, h = 3.4, col = P.cloth) {
  addBox(mesh, { center: [x, h / 2, z], size: [0.08, h, 0.08], bevel: 0.014, color: P.timberDark });
  addSpike(mesh, { at: [x, h, z], dir: [0, 1, 0], len: 0.22, r: 0.06, sides: 5, color: P.iron });
  addBeam(mesh, { from: [x - 0.36, h - 0.18, z], to: [x + 0.36, h - 0.18, z], width: 0.045, height: 0.05, bevel: 0.01, color: P.timberDark });
  addBox(mesh, { center: [x, h - 0.86, z], size: [0.6, 1.22, 0.035], bevel: 0.012, color: col });
  addBox(mesh, { center: [x, h - 1.44, z], size: [0.6, 0.06, 0.04], bevel: 0.012, color: mixc(col, hex('#e0c44a'), 0.55) });
  addBox(mesh, { center: [x, h - 0.86, z], size: [0.1, 0.9, 0.045], bevel: 0.01, color: mixc(col, hex('#e0c44a'), 0.45) });
}

// ═════════════════════════════════════════════════════════════════════════════════════════════
// RECIPES
// ═════════════════════════════════════════════════════════════════════════════════════════════
export const RECIPES = [
  // 1 ── croft cottage: small 4 x 4 m stone/plaster cottage ────────────────────────────────────
  {
    id: 'house_cottage_small',
    name: 'Croft cottage',
    seed: 101,
    region_tag: 'temperate_village',
    description: 'Smallest home: 4 x 4 m single-room stone-and-plaster cottage, door front-right, chimney right-rear, kitchen-garden fence.',
    palette: {
      timber: hex('#4e3a28'), timberDark: hex('#33261a'), timberLight: hex('#6d5236'), timberGrey: hex('#5d564b'),
      roofGrade: hex('#4f382b'), roofTileDark: hex('#2f221a'), roofTile: hex('#6a4a37'), moss: hex('#49513a'), mossLight: hex('#585f42'),
      plasterTint: hex('#d8cdb6'), plasterDirty: hex('#bfb094'), brickTint: hex('#8c8374'),
      stone: [hex('#8a857c'), hex('#79756c'), hex('#98938a'), hex('#827e75'), hex('#6a665d')],
    },
    blocks: [{
      halfW: 2, halfD: 2, offset: [0, 0], roof: { name: 'Roof_RoundTiles_4x4', rise: 3.73, eaveX: 2.76, overZ: 2.82 }, gable: 'Roof_Front_Brick4',
      levels: [{
        front: [T.pWW, T.pD],
        back: [T.pWW, T.bS],
        right: [T.bS, T.pWT],
        left: [T.bWT, T.pS],
      }],
      doors: [{ bay: 1, type: 'single', steps: true }],
      chimneys: [{ x: 1.02, z: -0.92 }],
    }],
    dressing: { flower: [{ block: 0, level: 0, side: 'front', bay: 0 }, { block: 0, level: 0, side: 'right', bay: 1 }] },
    clutter: [
      { kind: 'crate', x: -2.55, z: 1.72, rotY: 16 },
      { kind: 'barrel', x: -2.66, z: 2.5, rot: 0.2 },
      { kind: 'bench', x: 2.62, z: -0.35, rotY: 0 },
      { kind: 'pot', x: 0.08, z: 2.86, s: 0.85 },
      { kind: 'pot', x: -0.12, z: 3.06, s: 0.62, col: hex('#c28252') },
      { kind: 'woodpile', x: -2.62, z: -1.05, axis: 'z', logs: 7, len: 0.72, r: 0.07 },
      { kind: 'fence', x: -3.05, z: 2.1, x2: -3.05, z2: -1.35 },
    ],
    extras: {
      intact(mesh, rnd) {
        // kitchen-garden bed behind the fence: soil box + three rows of cabbages / flowers
        addBox(mesh, { center: [-3.95, 0.09, 0.35], size: [1.3, 0.18, 3.0], bevel: 0.04, color: hex('#4b3a2a') });
        if (!isLod1()) for (let i = 0; i < 3; i += 1) for (let j = 0; j < 4; j += 1) {
          const c = i === 1 ? P.leafLight : P.leaf;
          addBlob(mesh, { center: [-4.3 + i * 0.38, 0.27, -0.85 + j * 0.72], radii: [0.16, 0.13, 0.16], seg: 6, rings: 3, color: c, colorFn: (p, n) => scalec(c, 0.8 + 0.35 * Math.max(0, n[1])) });
          if ((i + j) % 2 === 0) addBox(mesh, { center: [-4.3 + i * 0.38, 0.41, -0.85 + j * 0.72], size: [0.07, 0.07, 0.07], bevel: 0.02, color: P.flowerA });
        }
      },
      damaged(mesh, rnd) { addBox(mesh, { center: [-3.95, 0.09, 0.35], size: [1.3, 0.18, 3.0], bevel: 0.04, color: hex('#4b3a2a') }); },
      destroyed(mesh, rnd) { addBox(mesh, { center: [-3.95, 0.09, 0.35], size: [1.3, 0.18, 3.0], bevel: 0.04, color: hex('#4b3a2a') }); },
      under(mesh, rnd) { addBox(mesh, { center: [-3.95, 0.09, 0.35], size: [1.3, 0.18, 3.0], bevel: 0.04, color: hex('#4b3a2a') }); },
    },
    damage: { hole: { block: 0, x: 1.22, y: 3.47 + 2.05, z: -1.15, rx: 1.05, ry: 0.95, rz: 1.15 }, breach: { block: 0, side: 'right', bay: 0, level: 0 }, door: 'ajar' },
    destroy: { keep: 'back_left' },
    build: { walls: (bi, side, bay) => side === 'back' && (bay === 0 || bay === 1) },
    scaffold: { halfW: 1.9 },
  },

  // 2 ── longhouse: 4 x 8 m, 1 storey, two roof vents/chimneys, oak porch ──────────────────────
  {
    id: 'house_longhouse',
    name: 'Longhouse',
    seed: 212,
    region_tag: 'temperate_village',
    description: 'Long single-storey 4 x 8 m hall-house: plaster front on a fieldstone shell, two chimneys, lean-to porch over the door, long woodpile.',
    palette: {
      timber: hex('#6a4526'), timberDark: hex('#442c18'), timberLight: hex('#8f6338'), timberGrey: hex('#6a5c48'),
      roofGrade: hex('#5a3f2a'), roofTileDark: hex('#382a1c'), roofTile: hex('#7a5638'), moss: hex('#525a3c'), mossLight: hex('#626a46'),
      plasterTint: hex('#cdb892'), plasterDirty: hex('#b9a17c'), brickTint: hex('#8a7a62'),
      stone: [hex('#8f8676'), hex('#7e7667'), hex('#9c9282'), hex('#878071'), hex('#6e685c')],
    },
    blocks: [{
      halfW: 2, halfD: 4, offset: [0, 0], roof: { name: 'Roof_RoundTiles_4x8', rise: 3.71, eaveX: 2.76, overZ: 4.85 }, gable: 'Roof_Front_Brick4',
      levels: [{
        front: [T.pWW, T.pD],
        back: [T.bS, T.bWT],
        right: [T.bS, T.bWW, T.bS, T.bS],
        left: [T.bS, T.bS, T.bWT, T.bS],
      }],
      doors: [{ bay: 1, type: 'single', steps: true }],
      chimneys: [{ x: -1.0, z: -2.55, kit: 'Prop_Chimney2' }, { x: -1.0, z: 2.1, kit: 'Prop_Chimney2' }],
      plinthCourses: 1,
    }],
    dressing: { kitWide: { front: true, back: false, sides: false }, kitThin: { front: false, back: false, sides: false }, flower: [{ block: 0, level: 0, side: 'front', bay: 0 }] },
    clutter: [
      { kind: 'bench', x: 2.66, z: 1.3, rotY: 0 },
      { kind: 'woodpile', x: -2.66, z: -1.3, axis: 'z', logs: 9, len: 0.86, r: 0.075 },
      { kind: 'crate', x: -2.55, z: 3.65, rotY: 14 },
      { kind: 'barrel', x: -2.66, z: 2.75, rot: 0.2 },
      { kind: 'barrel', x: 2.64, z: -2.9, r: 0.27, h: 0.66, rot: 0.5 },
      { kind: 'pot', x: 0.08, z: 4.86, s: 0.85 },
      { kind: 'pot', x: -0.14, z: 5.02, s: 0.6, col: hex('#c28252') },
    ],
    extras: {
      intact(mesh, rnd) {
        if (isLod1()) return;
        // timber porch: two posts + lean-to plank roof over the door bay (x = +1, z = 4)
        const z0 = 4.0, d = 1.0, yW = 3.05, yP = 2.52;
        for (const x of [0.1, 1.9]) {
          addBox(mesh, { center: [x, yP / 2, z0 + d], size: [0.15, yP, 0.15], bevel: 0.025, color: P.timber });
          addBox(mesh, { center: [x, 0.12, z0 + d], size: [0.34, 0.24, 0.34], bevel: 0.04, color: mixc(P.stone[1], P.stone[3], 0.5) });
          addBeam(mesh, { from: [x, yW, z0 + 0.04], to: [x, yP + 0.02, z0 + d + 0.12], width: 0.09, height: 0.11, bevel: 0.018, color: P.timberDark, up: [0, 0, 1] });
        }
        addBeam(mesh, { from: [0.0, yP - 0.04, z0 + d], to: [2.0, yP - 0.04, z0 + d], width: 0.12, height: 0.14, bevel: 0.02, color: P.timberDark });
        addBeam(mesh, { from: [0.1, yP + 0.24, z0 + d], to: [1.9, yP + 0.24, z0 + d], width: 0.07, height: 0.07, bevel: 0.012, color: P.timber });
        const slope = Math.atan2(yW - yP, d);
        for (let i = 0; i < 3; i += 1) {
          addBox(mesh, { center: [1.0, (yW + yP) / 2 + 0.2 + i * 0.005, z0 + d / 2 + 0.08], size: [2.5, 0.055, 0.42], bevel: 0.014, color: i % 2 ? P.plankPale : P.timberLight, basis: eulerBasis([-slope * 180 / Math.PI, 0, 0]) });
        }
        // fascia at the low eave + ledger at the wall (built roof edges, not a bare plane)
        addBeam(mesh, { from: [-0.2, yP + 0.16, z0 + d + 0.3], to: [2.2, yP + 0.16, z0 + d + 0.3], width: 0.06, height: 0.16, bevel: 0, color: P.timberDark });
        addBeam(mesh, { from: [-0.2, yW + 0.2, z0 + 0.06], to: [2.2, yW + 0.2, z0 + 0.06], width: 0.07, height: 0.14, bevel: 0, color: P.timberDark });
      },
    },
    damage: { hole: { block: 0, x: 1.2, y: 3.47 + 2.05, z: -2.25, rx: 1.05, ry: 0.95, rz: 1.35 }, breach: { block: 0, side: 'right', bay: 1, level: 0 }, door: 'ajar' },
    destroy: { keep: 'back_left' },
    build: { walls: (bi, side, bay) => (side === 'back' && bay <= 1) || (side === 'left' && bay === 0) },
    scaffold: { halfW: 1.9 },
  },

  // 3 ── two-storey townhouse: 4 x 6 m, stone ground floor + plastered jetty-like upper floor ──
  {
    id: 'house_townhouse',
    name: 'Two-storey townhouse',
    seed: 323,
    region_tag: 'temperate_town',
    description: 'Tall narrow 4 x 6 m townhouse: fieldstone ground floor, plaster-and-timber upper floor with belt beams, upper window boxes, shop sign, tall chimney.',
    palette: {
      timber: hex('#3d2c22'), timberDark: hex('#2a1e17'), timberLight: hex('#5c4632'), timberGrey: hex('#585048'),
      roofGrade: hex('#463833'), roofTileDark: hex('#2c2422'), roofTile: hex('#5e4a44'), moss: hex('#49513c'), mossLight: hex('#585f44'),
      plasterTint: hex('#d9c9a8'), plasterDirty: hex('#c2b08e'), brickTint: hex('#a37f6a'),
      stone: [hex('#8b8478'), hex('#7a7368'), hex('#9a9285'), hex('#837c70'), hex('#6b655c')],
      clothBlue: hex('#35547c'),
    },
    blocks: [{
      halfW: 2, halfD: 3, offset: [0, 0], roof: { name: 'Roof_RoundTiles_4x6', rise: 3.72, eaveX: 2.76, overZ: 3.79 }, gable: 'Roof_Front_Brick4',
      levels: [
        {
          front: [T.bWW, T.bD],
          back: [T.bS, T.bWT],
          right: [T.bS, T.bWT, T.bS],
          left: [T.bWT, T.bS, T.bS],
        },
        {
          front: [T.pWG, T.pWW],
          back: [T.pS, T.pWT],
          right: [T.pS, T.pWT, T.pS],
          left: [T.pS, T.pS, T.pWT],
        },
      ],
      doors: [{ bay: 1, type: 'single', steps: true }],
      chimneys: [{ x: -1.05, z: -1.1 }],
      midBand: true,
      plinthCourses: 1,
      braces: false,
    }],
    dressing: {
      kitWide: { front: [0], back: false, sides: false }, kitThin: { front: false, back: false, sides: false },
      flower: [{ block: 0, level: 1, side: 'front', bay: 1 }, { block: 0, level: 0, side: 'front', bay: 0 }],
    },
    clutter: [
      { kind: 'barrel', x: 2.62, z: 2.35, rot: 0.2 },
      { kind: 'crate', x: -2.56, z: 2.3, rotY: 12 },
      { kind: 'bench', x: 2.66, z: -0.75, rotY: 0 },
      { kind: 'pot', x: 0.08, z: 3.4, s: 0.8 },
    ],
    extras: {
      intact(mesh, rnd) {
        if (isLod1()) return;
        addSign(mesh, rnd, -0.2, 3.47 + 2.42, 3.0, P.clothBlue);
        // belt-course brackets under the upper floor (reads as a jettied storey)
        for (const x of [-1.7, -0.55, 0.6, 1.75]) addBox(mesh, { center: [x, 3.47 + 6.24 * 0 + 0.12, 3.0 + 0.2], size: [0.11, 0.24, 0.34], bevel: 0.02, color: P.timberDark });
      },
    },
    damage: { hole: { block: 0, x: 1.22, y: 3.47 + 6.24 + 2.05, z: -1.1, rx: 1.05, ry: 0.95, rz: 1.15 }, breach: { block: 0, side: 'right', bay: 0, level: 0 }, door: 'ajar' },
    destroy: { keep: 'back_left' },
    build: { walls: (bi, side, bay) => side === 'back' && bay <= 1 && false },
    scaffold: { halfW: 2.0 },
  },

  // 4 ── L-shaped farmhouse: main 6 x 8 m + front-right wing 4 x 4 m ────────────────────────────
  {
    id: 'house_farmhouse_l',
    name: 'L-shaped farmhouse',
    seed: 434,
    region_tag: 'temperate_village',
    description: 'L-shaped farmhouse: 6 x 8 m main range (door front-centre) plus a 4 x 4 m front-right wing (second door), cross-gable roofs, two stone chimneys, lean-to on the left.',
    palette: {
      timber: hex('#55391f'), timberDark: hex('#382514'), timberLight: hex('#74522f'), timberGrey: hex('#625748'),
      roofGrade: hex('#4f4a33'), roofTileDark: hex('#302d1f'), roofTile: hex('#6a6444'), moss: hex('#565f3c'), mossLight: hex('#666e46'),
      plasterTint: hex('#d6c8ac'), plasterDirty: hex('#c0af8f'), brickTint: hex('#93876f'),
      stone: [hex('#8d8678'), hex('#7c7568'), hex('#9a9284'), hex('#857e71'), hex('#6c665b')],
    },
    blocks: [
      {
        halfW: 3, halfD: 4, offset: [0, 0], roof: { name: 'Roof_RoundTiles_6x8', rise: 4.89, eaveX: 4.12, overZ: 4.85 }, gable: 'Roof_Front_Brick6',
        levels: [{
          front: [T.bWW, T.bD, T.bS],
          back: [T.bS, T.bWW, T.bS],
          right: [T.bS, T.bWT, 'none', 'none'],
          left: [T.bS, T.bS, T.bS, T.bS],
        }],
        doors: [{ bay: 1, type: 'peasant', steps: true }],
        chimneys: [{ x: -1.45, z: -2.2, kit: 'Prop_Chimney2' }],
        plinthCourses: 1,
        plinthStone: [1.2, 2.0],
        braces: false,
      },
      {
        halfW: 2, halfD: 2, offset: [5, 2], roof: { name: 'Roof_RoundTiles_4x4', rise: 3.73, eaveX: 2.76, overZ: 2.82 }, gable: 'Roof_Front_Brick4',
        levels: [{
          front: [T.pS, T.pD],
          back: [T.pS, T.pS],
          right: [T.pS, T.pS],
          left: ['none', 'none'],
        }],
        doors: [{ bay: 1, type: 'peasant', frame: 'flat', steps: true }],
        chimneys: [],
        skipCorners: ['-1,1'],
        noPlinthSides: ['left'],
        plinthCourses: 1,
        plinthStone: [1.2, 2.0],
        braces: false,
      },
    ],
    dressing: {
      kitWide: { front: false, back: false, sides: false }, kitThin: { front: false, back: false, sides: false },
      flower: [],
    },
    clutter: [
      { kind: 'barrel', x: -3.66, z: 3.55, rot: 0.25 },
      { kind: 'barrel', x: 1.45, z: 4.72, r: 0.28, h: 0.68, rot: 0.1 },
      { kind: 'crate', x: 7.55, z: 3.55, rotY: 20 },
      { kind: 'woodpile', x: -3.25, z: -2.4, axis: 'z', logs: 6, len: 0.8, r: 0.07 },
    ],
    extras: {
      intact(mesh, rnd) {
        // lean-to wood store on the left wall (main block)
        addLeanTo(mesh, rnd, {
          side: 'left', z0: -3.0, z1: -0.4, depth: 1.05, yWall: 2.62, yPost: 2.18,
          fill: (sx, px) => { if (!isLod1()) { addBox(mesh, { center: [px, 0.4, -1.7], size: [0.06, 0.08, 2.4], bevel: 0.012, color: P.timberDark }); } },
        });
        if (!isLod1()) {
          // valley flashing where the front-right wing roof cuts into the main roof (hides the cross-gable notch)
          addBeam(mesh, { from: [3.11, 4.3, -0.85], to: [3.11, 4.3, 4.85], width: 0.18, height: 0.12, bevel: 0, color: mixc(P.roofTileDark, P.timberDark, 0.4) });
          addBeam(mesh, { from: [3.0, 4.42, -0.85], to: [3.0, 4.42, 4.85], width: 0.1, height: 0.08, bevel: 0, color: P.roofTileDark });
        }
      },
    },
    damage: { hole: { block: 0, x: 1.7, y: 3.47 + 2.75, z: -2.25, rx: 1.35, ry: 1.15, rz: 1.5 }, breach: { block: 0, side: 'back', bay: 1, level: 0 }, door: 'ajar' },
    destroy: { keep: 'back_left', stump: { block: 0, x: -1.45, z: -2.2 } },
    build: { walls: (bi, side, bay) => bi === 0 && side === 'back' && bay <= 1 },
    scaffold: { halfW: 2.9 },
  },

  // 5 ── gabled stone house: 6 x 10 m wide single storey with steep roof, ridge cresting, side lean-to
  {
    id: 'house_gabled_town',
    name: 'Gabled stone house',
    seed: 545,
    region_tag: 'temperate_town',
    description: 'Wide 6 x 10 m stone house under a steep cross-ridge roof: cream gables, three front bays (window-door-window), ridge cresting, side lean-to shed, chimney left.',
    palette: {
      timber: hex('#46342a'), timberDark: hex('#2e2119'), timberLight: hex('#634c3a'), timberGrey: hex('#5c5349'),
      roofGrade: hex('#52332a'), roofTileDark: hex('#31201a'), roofTile: hex('#6e4433'), moss: hex('#4d543a'), mossLight: hex('#5c6244'),
      plasterTint: hex('#e0d6bd'), plasterDirty: hex('#cbbda0'), brickTint: hex('#9a8c78'),
      stone: [hex('#948d80'), hex('#837c6f'), hex('#a0988c'), hex('#8b8477'), hex('#726b60')],
    },
    blocks: [{
      halfW: 3, halfD: 5, offset: [0, 0], roof: { name: 'Roof_RoundTiles_6x10', rise: 4.89, eaveX: 4.12, overZ: 5.95 }, gable: 'Roof_Front_Brick6',
      levels: [{
        front: [T.bWW, T.bD, T.bWW],
        back: [T.bS, T.bS, T.bWW],
        right: [T.bS, T.bWT, T.bS, T.bWT, T.bS],
        left: [T.bS, T.bWT, T.bS, T.bS, T.bWT],
      }],
      doors: [{ bay: 1, type: 'single', steps: true }],
      chimneys: [{ x: -1.6, z: -2.6, kit: 'Prop_Chimney2' }],
      plinthCourses: 1,
    }],
    dressing: {
      kitWide: { front: [0], back: false, sides: false }, kitThin: { front: false, back: false, sides: false },
      flower: [{ block: 0, level: 0, side: 'front', bay: 0 }, { block: 0, level: 0, side: 'front', bay: 2 }],
    },
    clutter: [
      { kind: 'barrel', x: 2.65, z: 4.55, rot: 0.2 },
      { kind: 'crate', x: -2.6, z: 4.5, rotY: 10 },
      { kind: 'crate', x: -3.55, z: 4.15, rotY: -18 },
      { kind: 'pot', x: 0.08, z: 5.82, s: 0.85 },
      { kind: 'pot', x: -0.14, z: 5.98, s: 0.62, col: hex('#c28252') },
      { kind: 'woodpile', x: 4.25, z: -2.9, axis: 'z', logs: 8, len: 1.1, r: 0.075 },
      { kind: 'bench', x: -3.66, z: 0.9, rotY: 0 },
    ],
    extras: {
      intact(mesh, rnd) {
        if (isLod1()) return;
        // ridge cresting: small iron spikes along the ridge
        const { ridgeTop, wallTop, roofOverZ, floorY } = ctx();
        for (let i = 0; i < 5; i += 1) {
          const z = -2.2 + i * 1.1;
          addSpike(mesh, { at: [0, ridgeTop + 0.04, z], dir: [0, 1, 0], len: 0.42, r: 0.055, sides: 4, color: P.iron, phase: Math.PI / 4 });
          addBox(mesh, { center: [0, ridgeTop + 0.02, z], size: [0.12, 0.08, 0.12], bevel: 0.02, color: P.ironLight });
        }
        // lean-to shed on the right wall (rear half), sheltering the firewood
        addLeanTo(mesh, rnd, { side: 'right', z0: -3.4, z1: -0.6, depth: 1.2, yWall: 2.75, yPost: 2.2, planks: true });
        void wallTop; void floorY;
      },
    },
    damage: { hole: { block: 0, x: 1.75, y: 3.47 + 2.75, z: -2.2, rx: 1.35, ry: 1.15, rz: 1.6 }, breach: { block: 0, side: 'right', bay: 3, level: 0 }, door: 'ajar' },
    destroy: { keep: 'back_left' },
    build: { walls: (bi, side, bay) => side === 'back' && bay <= 1 },
    scaffold: { halfW: 2.9 },
  },

  // 6 ── timber hall: 8 x 10 m great hall, double door under a porch, banners, two chimneys ─────
  {
    id: 'house_timber_hall',
    name: 'Timber hall',
    seed: 656,
    region_tag: 'temperate_village',
    description: 'Largest Wave 1 home: 8 x 10 m timber-and-plaster hall under a tall 8 m eave-to-eave roof, porch with banners flanking the double door, twin chimneys, ridge finials.',
    palette: {
      timber: hex('#58361c'), timberDark: hex('#36200f'), timberLight: hex('#7d5228'), timberGrey: hex('#695744'),
      roofGrade: hex('#523026'), roofTileDark: hex('#311e18'), roofTile: hex('#6e4030'), moss: hex('#4d5438'), mossLight: hex('#5c6242'),
      plasterTint: hex('#d2c09a'), plasterDirty: hex('#bda77f'), brickTint: hex('#86796a'),
      stone: [hex('#8e8779'), hex('#7d7669'), hex('#9b9486'), hex('#868072'), hex('#6d675c')],
      cloth: hex('#a33a2e'), clothBlue: hex('#8a2f2a'),
    },
    blocks: [{
      halfW: 4, halfD: 5, offset: [0, 0], roof: { name: 'Roof_RoundTiles_8x10', rise: 6.0, eaveX: 4.98, overZ: 6.0 }, gable: 'Roof_Front_Brick8',
      levels: [{
        front: [T.pWW, T.pS, T.pD, T.pWW],
        back: [T.bS, T.bWT, T.bS, T.bS],
        right: [T.bS, T.bS, T.bWW, T.bS, T.bS],
        left: [T.bS, T.bWT, T.bS, T.bWT, T.bS],
      }],
      doors: [{ bay: 2, type: 'double', steps: true }],
      chimneys: [{ x: -1.25, z: -2.9, kit: 'Prop_Chimney2' }, { x: -1.25, z: 2.9, kit: 'Prop_Chimney2' }],
      plinthCourses: 1,
      plinthStone: [1.15, 1.9],
      finialSize: 1.3,
      mossDensity: 1.35,
    }],
    dressing: {
      kitWide: { front: [2], back: false, sides: false }, kitThin: { front: false, back: false, sides: false },
      flower: [{ block: 0, level: 0, side: 'front', bay: 0 }, { block: 0, level: 0, side: 'front', bay: 3 }],
    },
    clutter: [
      { kind: 'barrel', x: 4.66, z: 4.4, rot: 0.2 },
      { kind: 'barrel', x: -4.66, z: 4.45, rot: 0.5 },
      { kind: 'crate', x: 4.55, z: 3.55, rotY: 12 },
      { kind: 'bench', x: -4.66, z: 0.4, rotY: 0 },
      { kind: 'woodpile', x: 4.7, z: -2.6, axis: 'z', logs: 7, len: 1.0, r: 0.075 },
      { kind: 'pot', x: 0.12, z: 5.86, s: 0.85 },
    ],
    extras: {
      intact(mesh, rnd) {
        if (isLod1()) return;
        const dx = 1.0, z0 = 5.0, d = 1.25, yP = 2.78, yW = 3.15;
        // porch posts on stone pads
        for (const x of [dx - 0.95, dx + 0.95]) {
          addBox(mesh, { center: [x, yP / 2, z0 + d], size: [0.19, yP, 0.19], bevel: 0.03, color: P.timber });
          addBox(mesh, { center: [x, 0.15, z0 + d], size: [0.42, 0.30, 0.42], bevel: 0.045, color: mixc(P.stone[0], P.stone[2], 0.5) });
          addBeam(mesh, { from: [x, yW, z0 + 0.04], to: [x, yP + 0.04, z0 + d + 0.22], width: 0.11, height: 0.14, bevel: 0.022, color: P.timberDark, up: [0, 0, 1] });
          // diagonal knee braces
          addBeam(mesh, { from: [x, yP - 0.55, z0 + d], to: [x + (x < dx ? 0.42 : -0.42), yP - 0.06, z0 + d], width: 0.08, height: 0.1, bevel: 0.016, color: P.timberDark, up: [0, 0, 1] });
        }
        addBeam(mesh, { from: [dx - 1.2, yP - 0.04, z0 + d], to: [dx + 1.2, yP - 0.04, z0 + d], width: 0.16, height: 0.18, bevel: 0.024, color: P.timberDark });
        addBeam(mesh, { from: [dx - 1.1, yP + 0.3, z0 + d + 0.02], to: [dx + 1.1, yP + 0.3, z0 + d + 0.02], width: 0.09, height: 0.09, bevel: 0.014, color: P.timber });
        // plank porch roof sloping down from the wall
        const slope = Math.atan2(yW - yP, d + 0.1);
        for (let i = 0; i < 5; i += 1) {
          addBox(mesh, { center: [dx - 1.0 + i * 0.5, (yW + yP) / 2 + 0.24, z0 + d / 2 + 0.2], size: [0.47, 0.06, d + 0.75], bevel: 0.016, color: i % 2 ? P.plankPale : P.timberLight, basis: eulerBasis([-slope * 180 / Math.PI, 0, 0]) });
        }
        // fascia at the low eave + ledger at the wall (built porch roof edges)
        addBeam(mesh, { from: [dx - 1.25, yP + 0.2, z0 + d + 0.55], to: [dx + 1.25, yP + 0.2, z0 + d + 0.55], width: 0.07, height: 0.18, bevel: 0, color: P.timberDark });
        addBeam(mesh, { from: [dx - 1.25, yW + 0.24, z0 + 0.06], to: [dx + 1.25, yW + 0.24, z0 + 0.06], width: 0.08, height: 0.15, bevel: 0, color: P.timberDark });
        // banners on poles flanking the porch
        addBanner(mesh, rnd, dx - 1.55, z0 + d - 0.15, 3.5, P.cloth);
        addBanner(mesh, rnd, dx + 1.55, z0 + d - 0.15, 3.5, P.cloth);
        // wide top step slab under the door
        addBox(mesh, { center: [dx, 0.36, z0 + 0.05], size: [1.9, 0.08, 0.42], bevel: 0.03, color: P.step });
      },
      damaged(mesh, rnd) {
        if (isLod1()) return;
        // one banner pole snapped, banner fallen on the ground
        addBox(mesh, { center: [2.55, 1.75, 6.25], size: [0.08, 3.5, 0.08], bevel: 0.014, color: P.timberDark, basis: eulerBasis([-10, 0, 0]) });
        addBox(mesh, { center: [2.9, 0.06, 6.75], size: [0.62, 0.04, 1.35], bevel: 0.012, color: P.cloth });
        addBox(mesh, { center: [2.9, 0.085, 6.75], size: [0.1, 0.045, 1.1], bevel: 0.01, color: mixc(P.cloth, hex('#e0c44a'), 0.5) });
      },
      destroyed(mesh, rnd) {
        // a charred banner pole still standing
        addBox(mesh, { center: [-0.55, 1.0, 6.1], size: [0.08, 2.0, 0.08], bevel: 0.014, color: P.charMid });
        addSpike(mesh, { at: [-0.55, 2.0, 6.1], dir: [0.1, 1, 0], len: 0.28, r: 0.05, sides: 4, color: P.char });
      },
    },
    damage: { hole: { block: 0, x: 2.0, y: 3.47 + 3.2, z: -2.4, rx: 1.55, ry: 1.3, rz: 1.8 }, breach: { block: 0, side: 'right', bay: 2, level: 0 }, door: 'ajar' },
    destroy: { keep: 'back_left', stump: { block: 0, x: -1.25, z: -2.9 } },
    build: { walls: (bi, side, bay) => side === 'back' && bay <= 1 },
    scaffold: { halfW: 2.6 },
  },
];

export const RECIPE_BY_ID = Object.fromEntries(RECIPES.map((r) => [r.id, r]));
void LOD;
