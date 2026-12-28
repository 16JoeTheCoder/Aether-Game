// build_icons.mjs — 2D deliverables: simple map icons (SVG, 128×128) and boss portrait cards for the
// guide board (SVG with labels + PNG emblem, 512×512). All procedural, deterministic, no external art.
// Outputs: aether/assets/models/pairs/f2-world-b/icons/*.svg + icons.json
//          aether/assets/models/pairs/f2-world-b/boss_portraits/*.svg|*.png + boss_portraits.json
// Usage: node assets/tools/asset-pipeline/pairs/f2-world-b/build_icons.mjs
import fs from 'node:fs';
import path from 'node:path';
import { GODOT_ROOT, RES_ROOT } from './lib_world.mjs';
import { encodePng } from '../../gate/lib_gate.mjs';

// ── tiny raster canvas (RGB8) ────────────────────────────────────────────────────────────────────
class Canvas {
  constructor(w, h) { this.w = w; this.h = h; this.d = new Uint8Array(w * h * 3); }
  set(x, y, c, a = 1) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 3;
    for (let k = 0; k < 3; k += 1) this.d[i + k] = Math.round(this.d[i + k] * (1 - a) + c[k] * a);
  }
  vgrad(top, bot) { for (let y = 0; y < this.h; y += 1) { const t = y / (this.h - 1); const c = [0, 1, 2].map((k) => top[k] + (bot[k] - top[k]) * t); for (let x = 0; x < this.w; x += 1) this.set(x, y, c); } }
  radial(cx, cy, r, c, a0 = 1) { for (let y = Math.max(0, Math.floor(cy - r)); y < Math.min(this.h, Math.ceil(cy + r)); y += 1) for (let x = Math.max(0, Math.floor(cx - r)); x < Math.min(this.w, Math.ceil(cx + r)); x += 1) { const d = Math.hypot(x - cx, y - cy) / r; if (d < 1) this.set(x, y, c, a0 * (1 - d) ** 1.6); } }
  rect(x0, y0, x1, y1, c, a = 1) { for (let y = Math.floor(y0); y < y1; y += 1) for (let x = Math.floor(x0); x < x1; x += 1) this.set(x, y, c, a); }
  ellipse(cx, cy, rx, ry, c, a = 1, ang = 0) {
    const ca = Math.cos(ang), sa = Math.sin(ang); const R = Math.max(rx, ry) + 2;
    for (let y = Math.floor(cy - R); y <= cy + R; y += 1) for (let x = Math.floor(cx - R); x <= cx + R; x += 1) {
      const dx = x - cx, dy = y - cy; const u = (dx * ca + dy * sa) / rx, v = (-dx * sa + dy * ca) / ry;
      if (u * u + v * v <= 1) this.set(x, y, c, a);
    }
  }
  ring(cx, cy, rOut, rIn, c, a = 1) {
    for (let y = Math.floor(cy - rOut); y <= cy + rOut; y += 1) for (let x = Math.floor(cx - rOut); x <= cx + rOut; x += 1) {
      const d = Math.hypot(x - cx, y - cy); if (d <= rOut && d >= rIn) this.set(x, y, c, a);
    }
  }
  poly(pts, c, a = 1, stroke = null) {
    let mnx = Infinity, mny = Infinity, mxx = -Infinity, mxy = -Infinity;
    for (const [x, y] of pts) { mnx = Math.min(mnx, x); mny = Math.min(mny, y); mxx = Math.max(mxx, x); mxy = Math.max(mxy, y); }
    const inside = (x, y) => { let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i, i += 1) { const [xi, yi] = pts[i], [xj, yj] = pts[j]; if (((yi > y) !== (yj > y)) && (x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)) ins = !ins; } return ins; };
    for (let y = Math.floor(mny); y <= mxy; y += 1) for (let x = Math.floor(mnx); x <= mxx; x += 1) if (inside(x + 0.5, y + 0.5)) this.set(x, y, c, a);
    if (stroke) { for (let i = 0; i < pts.length; i += 1) { const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length]; const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let k = 0; k <= n; k += 1) { const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n; for (let oy = -stroke.r; oy <= stroke.r; oy += 1) for (let ox = -stroke.r; ox <= stroke.r; ox += 1) if (ox * ox + oy * oy <= stroke.r * stroke.r) this.set(Math.round(x + ox), Math.round(y + oy), stroke.c ?? c, stroke.a ?? 1); } } }
  }
  line(x0, y0, x1, y1, r, c, a = 1) { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)); for (let k = 0; k <= n; k += 1) { const x = x0 + ((x1 - x0) * k) / n, y = y0 + ((y1 - y0) * k) / n; for (let oy = -r; oy <= r; oy += 1) for (let ox = -r; ox <= r; ox += 1) if (ox * ox + oy * oy <= r * r) this.set(Math.round(x + ox), Math.round(y + oy), c, a); } }
  png(file) { encodePng(file, this.w, this.h, Buffer.from(this.d)); }
}
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

// ── 1. MAP ICONS (SVG 128×128) ────────────────────────────────────────────────────────────────────
const ICONS = [
  { id: 'house', name: 'House / home', kind: 'map_icon', badge: '#c8763a', badge2: '#7d4320', fg: '#fff3df', accent: '#5a2f14',
    svg: `<polygon points="64,20 108,58 98,58 98,102 70,102 70,74 58,74 58,102 30,102 30,58 20,58" fill="${'#fff3df'}"/><rect x="86" y="26" width="11" height="20" rx="2" fill="#fff3df"/><rect x="34" y="66" width="13" height="13" rx="2" fill="#7d4320"/><rect x="81" y="66" width="13" height="13" rx="2" fill="#7d4320"/>` },
  { id: 'mine', name: 'Mine / aether mine', kind: 'map_icon', badge: '#5b6472', badge2: '#2c323c', fg: '#ffe2a8', accent: '#ffb43a',
    svg: `<path d="M26 104 V62 a38 38 0 0 1 76 0 V104 H82 V66 a20 20 0 0 0 -36 0 V104 Z" fill="#ffe2a8"/><polygon points="64,46 78,72 64,98 50,72" fill="#7fe6ff" stroke="#2c323c" stroke-width="3"/><polygon points="64,54 71,72 64,90 57,72" fill="#e8fbff"/><rect x="20" y="100" width="88" height="9" rx="3" fill="#ffb43a"/>` },
  { id: 'church', name: 'Church', kind: 'map_icon', badge: '#5560a8', badge2: '#2a2f63', fg: '#fff4e0', accent: '#ffd772',
    svg: `<rect x="70" y="14" width="8" height="34" rx="2" fill="#fff4e0"/><rect x="61" y="23" width="26" height="8" rx="2" fill="#fff4e0"/><polygon points="86,44 86,104 34,104 34,56 74,34 74,44" fill="#fff4e0"/><path d="M52 104 V82 a10 10 0 0 1 20 0 V104 Z" fill="#2a2f63"/><circle cx="62" cy="66" r="8" fill="#ffd772"/><rect x="40" y="92" width="84" height="10" rx="3" fill="#ffd772" opacity="0.001"/>` },
  { id: 'lair', name: 'Boss lair', kind: 'map_icon', badge: '#8a2222', badge2: '#2a0c0f', fg: '#ffe8d6', accent: '#ff8a2a',
    svg: `<path d="M30 104 L22 46 Q30 58 40 60 Q36 42 46 30 Q54 48 64 50 Q74 48 82 30 Q92 42 88 60 Q98 58 106 46 L98 104 Z" fill="#ffe8d6"/><path d="M46 104 V84 a18 18 0 0 1 36 0 V104 Z" fill="#2a0c0f"/><polygon points="46,84 52,92 58,82 64,94 70,82 76,92 82,84 82,104 46,104" fill="#ffe8d6"/><circle cx="54" cy="68" r="4.5" fill="#ff8a2a"/><circle cx="74" cy="68" r="4.5" fill="#ff8a2a"/>` },
  { id: 'landmark', name: 'Region landmark', kind: 'map_icon', badge: '#2f8a6e', badge2: '#123f39', fg: '#eafff4', accent: '#ffd45a',
    svg: `<polygon points="64,14 74,54 86,104 42,104 54,54" fill="#eafff4"/><polygon points="64,14 74,54 64,64 54,54" fill="#9fe0ff"/><polygon points="42,104 54,62 48,104" fill="#ffd45a" opacity="0.85"/><polygon points="86,104 74,62 80,104" fill="#ffd45a" opacity="0.85"/><circle cx="64" cy="22" r="12" fill="none" stroke="#ffd45a" stroke-width="4" opacity="0.9"/><rect x="30" y="100" width="68" height="9" rx="3" fill="#ffd45a"/>` },
  { id: 'outpost', name: 'Outpost', kind: 'map_icon', badge: '#7c8a4a', badge2: '#333d1c', fg: '#f6f0d8', accent: '#e0553a',
    svg: `<polygon points="40,104 46,46 82,46 88,104" fill="#f6f0d8"/><rect x="38" y="30" width="52" height="20" rx="3" fill="#f6f0d8"/><rect x="38" y="30" width="52" height="8" fill="#e0553a"/><rect x="58" y="66" width="12" height="18" rx="2" fill="#333d1c"/><polygon points="64,8 64,30 92,19" fill="#e0553a"/><rect x="22" y="74" width="10" height="30" fill="#f6f0d8"/><polygon points="27,62 22,74 32,74" fill="#f6f0d8"/><rect x="96" y="74" width="10" height="30" fill="#f6f0d8"/><polygon points="101,62 96,74 106,74" fill="#f6f0d8"/>` },
];
export function buildIcons() {
  const dir = path.join(GODOT_ROOT, 'icons'); fs.mkdirSync(dir, { recursive: true });
  const manifest = { schema: 'f2-world-b/icons/1', kind: 'map_icons', format: 'SVG 1.1, 128x128 viewBox, no external refs, importable by Godot 4 as Texture2D', generated_by: 'build_icons.mjs', icons: [] };
  for (const ic of ICONS) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <defs>
    <radialGradient id="bg_${ic.id}" cx="50%" cy="38%" r="72%"><stop offset="0" stop-color="${ic.badge}"/><stop offset="1" stop-color="${ic.badge2}"/></radialGradient>
  </defs>
  <rect x="4" y="4" width="120" height="120" rx="24" fill="url(#bg_${ic.id})" stroke="#f6ecd8" stroke-width="5" stroke-opacity="0.9"/>
  <g>${ic.svg.replace(/fill="#fff3df"/g, `fill="${ic.fg}"`).replace(/fill="#ffe2a8"/g, `fill="${ic.fg}"`).replace(/fill="#fff4e0"/g, `fill="${ic.fg}"`).replace(/fill="#ffe8d6"/g, `fill="${ic.fg}"`).replace(/fill="#eafff4"/g, `fill="${ic.fg}"`).replace(/fill="#f6f0d8"/g, `fill="${ic.fg}"`)}</g>
</svg>
`;
    fs.writeFileSync(path.join(dir, `${ic.id}.svg`), svg);
    manifest.icons.push({ id: ic.id, name: ic.name, kind: ic.kind, file: path.join(dir, `${ic.id}.svg`).replace(/\\/g, '/').replace(/^.*?aether\//, 'res://'), format: 'svg', size_px: [128, 128], badge_colors: [ic.badge, ic.badge2], foreground: ic.fg, accent: ic.accent, map_usage: 'billboard/UI marker, scale 24–48 px on minimap, 64 px on world map' });
  }
  manifest.count = manifest.icons.length;
  fs.writeFileSync(path.join(dir, 'icons.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

// ── 2. BOSS PORTRAIT CARDS (SVG labelled + PNG emblem, 512×512) ──────────────────────────────────
const BOSSES = [
  { id: 'ashen_colossus', boss_id: 'ASHEN_COLOSSUS', display: 'Ashen Colossus', ascended: 'Ascended Colossus', tagline: 'Cinder titan of the basalt canyons', bg: ['#2a1410', '#0d0706'], accent: '#ff7a2a', accent2: '#ffc45a', glow: '#ff5a1c', lair: 'lair_hard',
    draw(c) {
      // hunched titan torso, horned head, fissure cracks
      c.poly([[146, 470], [168, 330], [214, 250], [298, 250], [344, 330], [366, 470]], [40, 30, 38]);
      c.poly([[196, 300], [64, 262], [44, 300], [122, 382], [182, 372]], [34, 26, 34]);
      c.poly([[316, 300], [448, 262], [468, 300], [390, 382], [330, 372]], [34, 26, 34]);
      c.ellipse(256, 196, 64, 62, [48, 38, 50]);
      c.poly([[208, 170], [150, 96], [214, 142]], [60, 48, 64]); c.poly([[304, 170], [362, 96], [298, 142]], [60, 48, 64]);
      c.poly([[236, 150], [256, 120], [276, 150], [256, 168]], [70, 56, 76]);
      // glowing eyes + chest core
      c.radial(232, 198, 18, rgb('#ff8a2a'), 0.9); c.radial(280, 198, 18, rgb('#ff8a2a'), 0.9);
      c.radial(232, 198, 6, rgb('#ffe6a0')); c.radial(280, 198, 6, rgb('#ffe6a0'));
      c.radial(256, 322, 60, rgb('#ff5a1c'), 0.75); c.radial(256, 322, 26, rgb('#ffd27a'), 0.95);
      // cracks
      c.line(256, 322, 210, 392, 3, rgb('#ff9a3a'), 0.9); c.line(256, 322, 304, 380, 3, rgb('#ff9a3a'), 0.9);
      c.line(256, 322, 250, 446, 3, rgb('#ff9a3a'), 0.85); c.line(210, 392, 180, 448, 2, rgb('#ff7a2a'), 0.8); c.line(304, 380, 336, 452, 2, rgb('#ff7a2a'), 0.8);
      // shoulder spikes
      for (const [x, y, dx] of [[150, 268, -1], [362, 268, 1], [184, 246, -1], [328, 246, 1]]) c.poly([[x, y], [x + dx * 44, y - 54], [x + dx * 16, y + 8]], [74, 60, 82]);
    } },
  { id: 'hive_lord', boss_id: 'HIVE_LORD', display: 'The Hive-Lord', ascended: 'Ascended Hive-Lord', tagline: 'Winged swarm-tyrant of the wilds', bg: ['#2a1240', '#0b0614'], accent: '#c45aff', accent2: '#ff7ad9', glow: '#9b4dff', lair: 'lair_easy',
    draw(c) {
      // wings (ellipses rotated) + insect body + crown horns
      c.ellipse(130, 250, 112, 52, [58, 30, 92], 0.92, -0.5); c.ellipse(382, 250, 112, 52, [58, 30, 92], 0.92, 0.5);
      c.ellipse(116, 322, 78, 34, [40, 20, 68], 0.9, -0.18); c.ellipse(396, 322, 78, 34, [40, 20, 68], 0.9, 0.18);
      c.poly([[256, 300], [300, 404], [256, 470], [212, 404]], [46, 28, 70]);
      c.ellipse(256, 270, 54, 74, [70, 40, 104]); c.ellipse(256, 222, 40, 30, [86, 52, 122]);
      c.poly([[226, 200], [176, 112], [232, 178]], [92, 60, 130]); c.poly([[286, 200], [336, 112], [280, 178]], [92, 60, 130]);
      c.poly([[246, 194], [256, 140], [266, 194]], [120, 84, 160]);
      c.radial(238, 224, 16, rgb('#ff5ad0'), 0.9); c.radial(274, 224, 16, rgb('#ff5ad0'), 0.9);
      c.radial(238, 224, 5, rgb('#ffe0fa')); c.radial(274, 224, 5, rgb('#ffe0fa'));
      c.radial(256, 300, 34, rgb('#b45aff'), 0.8); c.radial(256, 300, 12, rgb('#fff0ff'), 0.95);
      for (let k = -2; k <= 2; k += 1) c.line(256, 330, 256 + k * 22, 362 + Math.abs(k) * 6, 3, rgb('#d27aff'), 0.85);
      c.ellipse(256, 300, 54, 74, [0, 0, 0], 0.0);
    } },
  { id: 'rift_archon', boss_id: 'RIFT_ARCHON', display: 'The Rift-Archon', ascended: 'Ascended Rift-Archon', tagline: 'Prism sovereign of the Ashen Rift', bg: ['#17123f', '#05040f'], accent: '#7a6bff', accent2: '#4fd3ff', glow: '#8a5cff', lair: 'lair_deadly',
    draw(c) {
      // halo ring + robe + prism shards
      c.ring(256, 168, 112, 96, [110, 92, 232], 0.9); c.ring(256, 168, 86, 78, [79, 211, 255], 0.8);
      c.poly([[256, 210], [322, 360], [300, 470], [212, 470], [190, 360]], [32, 28, 86]);
      c.poly([[256, 228], [286, 250], [256, 286], [226, 250]], [60, 54, 140]);
      c.ellipse(256, 246, 34, 38, [42, 38, 108]);
      c.poly([[256, 214], [288, 180], [268, 240]], [120, 104, 240]); c.poly([[256, 214], [224, 180], [244, 240]], [79, 211, 255]);
      c.radial(256, 250, 12, rgb('#c9c0ff'), 1);
      // floating prisms
      for (const [x, y, s] of [[104, 300, 1], [408, 300, 1], [152, 160, 0.8], [360, 160, 0.8], [256, 388, 0.9]]) {
        c.poly([[x, y - 26 * s], [x + 18 * s, y], [x, y + 26 * s], [x - 18 * s, y]], [86, 70, 200], 0.95);
        c.poly([[x, y - 26 * s], [x + 18 * s, y], [x, y]], [140, 230, 255], 0.9);
      }
      c.radial(256, 360, 60, rgb('#8a5cff'), 0.55);
      c.radial(256, 96, 90, rgb('#4fd3ff'), 0.22);
    } },
];
export function buildPortraits() {
  const dir = path.join(GODOT_ROOT, 'boss_portraits'); fs.mkdirSync(dir, { recursive: true });
  const manifest = { schema: 'f2-world-b/boss_portraits/1', kind: 'boss_portraits', status: 'PLACEHOLDER CARDS — procedural emblems, not final painted art', format: 'SVG (framed card with name labels) + PNG 512x512 (emblem only, no text; font-free raster)', generated_by: 'build_icons.mjs', portraits: [] };
  for (const b of BOSSES) {
    // PNG emblem card
    const c = new Canvas(512, 512);
    c.vgrad(rgb(b.bg[0]), rgb(b.bg[1]));
    c.radial(256, 280, 300, rgb(b.accent), 0.12);
    // corner ticks + frame
    for (const [x0, y0, x1, y1] of [[20, 20, 492, 20], [492, 20, 492, 492], [492, 492, 20, 492], [20, 492, 20, 20]]) c.line(x0, y0, x1, y1, 3, rgb(b.accent2), 0.75);
    c.ring(256, 256, 232, 224, rgb(b.accent), 0.55);
    b.draw(c);
    // bottom name plate bar (colour band; text lives in the SVG twin)
    c.rect(20, 430, 492, 492, [10, 8, 14], 0.72);
    c.rect(20, 430, 492, 434, rgb(b.accent), 0.9);
    c.rect(20, 488, 492, 492, rgb(b.accent2), 0.8);
    // accent pips (left/right bottom)
    c.rect(38, 452, 120, 462, rgb(b.accent), 0.9);
    c.rect(392, 452, 474, 462, rgb(b.accent2), 0.9);
    const png = path.join(dir, `${b.id}.png`); c.png(png);
    // SVG labelled twin
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="g_${b.id}" cx="50%" cy="46%" r="78%"><stop offset="0" stop-color="${b.bg[0]}"/><stop offset="1" stop-color="${b.bg[1]}"/></radialGradient>
    <radialGradient id="glow_${b.id}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${b.glow}" stop-opacity="0.55"/><stop offset="1" stop-color="${b.glow}" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="512" height="512" fill="url(#g_${b.id})"/>
  <circle cx="256" cy="256" r="236" fill="none" stroke="${b.accent}" stroke-opacity="0.55" stroke-width="8"/>
  <circle cx="256" cy="222" r="150" fill="url(#glow_${b.id})"/>
  <rect x="20" y="20" width="472" height="472" fill="none" stroke="${b.accent2}" stroke-opacity="0.75" stroke-width="6"/>
  <rect x="20" y="424" width="472" height="68" fill="#0a080e" fill-opacity="0.74"/>
  <rect x="20" y="424" width="472" height="5" fill="${b.accent}"/>
  <rect x="20" y="486" width="472" height="6" fill="${b.accent2}"/>
  <text x="38" y="456" font-family="Georgia, 'Times New Roman', serif" font-size="34" font-weight="700" fill="#fff4e4">${b.display.replace(/&/g, '&amp;')}</text>
  <text x="38" y="480" font-family="Verdana, Arial, sans-serif" font-size="15" fill="${b.accent2}">${b.boss_id} · ${b.tagline.replace(/&/g, '&amp;')}</text>
  <text x="474" y="52" text-anchor="end" font-family="Verdana, Arial, sans-serif" font-size="13" fill="#ffffff" fill-opacity="0.75">PLACEHOLDER · ${b.id}</text>
  <circle cx="256" cy="248" r="92" fill="none" stroke="${b.accent}" stroke-width="10" stroke-opacity="0.85" stroke-dasharray="18 10"/>
  <path d="M256 168 L286 210 L256 314 L226 210 Z" fill="${b.accent2}" fill-opacity="0.9"/>
  <path d="M256 168 L286 210 L256 240 Z" fill="#ffffff" fill-opacity="0.75"/>
  <text x="474" y="472" text-anchor="end" font-family="Verdana, Arial, sans-serif" font-size="13" fill="#ffffff" fill-opacity="0.8">ASCENDED: ${b.ascended.toUpperCase()}</text>
</svg>
`;
    const svgFile = path.join(dir, `${b.id}.svg`); fs.writeFileSync(svgFile, svg);
    manifest.portraits.push({
      id: b.id, boss_id: b.boss_id, display_name: b.display, ascended_name: b.ascended, tagline: b.tagline,
      svg: `${RES_ROOT}/boss_portraits/${b.id}.svg`, png: `${RES_ROOT}/boss_portraits/${b.id}.png`, size_px: [512, 512],
      label_in: 'svg', accent_colors: [b.accent, b.accent2, b.glow], suggested_lair_asset: b.lair, placeholder: true,
    });
  }
  manifest.count = manifest.portraits.length;
  fs.writeFileSync(path.join(dir, 'boss_portraits.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const i = buildIcons(); const p = buildPortraits();
  console.log(`icons: ${i.count} SVG (128x128) -> icons/icons.json`);
  console.log(`boss_portraits: ${p.count} cards (SVG + PNG 512x512) -> boss_portraits/boss_portraits.json`);
}
