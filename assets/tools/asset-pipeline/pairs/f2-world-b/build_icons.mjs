// build_icons.mjs — 2D deliverables: layered map icons (SVG, 128×128) and boss portrait cards for the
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
  speckle(n, c, seed, aMax = 0.8, size = 2) {
    let s = seed >>> 0;
    for (let i = 0; i < n; i += 1) {
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const x = (s >>> 8) % this.w;
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const y = (s >>> 8) % this.h;
      s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const a = (s / 4294967296) * aMax;
      const r = size > 1 ? 1 + ((s >>> 20) % size) : 1;
      this.rect(x, y, x + r, y + r, c, a);
    }
  }
  vignette(c = [0, 0, 0], strength = 0.55, edge = 0.62) {
    for (let y = 0; y < this.h; y += 1) for (let x = 0; x < this.w; x += 1) {
      const nx = (x / (this.w - 1)) * 2 - 1, ny = (y / (this.h - 1)) * 2 - 1;
      const d = Math.sqrt(nx * nx + ny * ny) / 1.4142; const a = Math.max(0, (d - edge) / (1 - edge)) ** 1.7 * strength;
      if (a > 0.002) this.set(x, y, c, a);
    }
  }
  png(file) { encodePng(file, this.w, this.h, Buffer.from(this.d)); }
}
const rgb = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];

// ── 1. MAP ICONS (SVG 128×128, layered pictograms) ───────────────────────────────────────────────
const ICONS = [
  { id: 'house', name: 'House / home', kind: 'map_icon', badge: '#c8763a', badge2: '#6f3a1a', fg: '#fff3e2', accent: '#ffd772',
    svg: `<g stroke="#3a1e10" stroke-opacity="0.55" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
  <rect x="31" y="58" width="38" height="45" fill="${'#fff3e2'}"/>
  <rect x="69" y="58" width="24" height="45" fill="#dccbb0"/>
  <rect x="31" y="92" width="62" height="11" fill="#9b876d"/>
  <rect x="31" y="92" width="62" height="3.5" fill="#c2af93" stroke="none"/>
  <rect x="40" y="97" width="9" height="6" fill="#766550" stroke="none"/>
  <rect x="56" y="97" width="9" height="6" fill="#85735c" stroke="none"/>
  <rect x="82" y="97" width="8" height="6" fill="#766550" stroke="none"/>
  <polygon points="64,14 113,56 103,61 64,29 25,61 15,56" fill="#6a3416" stroke="none"/>
  <polygon points="64,20 106,56 100,61 64,33 28,61 22,56" fill="#fff3e2"/>
  <polygon points="64,20 64,33 100,61 106,56" fill="#e2d1b4" stroke="none"/>
  <line x1="64" y1="18" x2="64" y2="33" stroke="#c8b696" stroke-width="2"/>
  <rect x="83" y="22" width="12" height="24" fill="#8a5030"/>
  <rect x="81" y="19" width="16" height="6" rx="1.5" fill="#b8744a"/>
  <rect x="86" y="29" width="6" height="8" fill="#5e3219" stroke="none"/>
  <path d="M54 103 V82 a10 10 0 0 1 20 0 V103 Z" fill="#5a2f14"/>
  <path d="M57 103 V82.5 a7 7 0 0 1 14 0 V103 Z" fill="#7a4520" stroke="none"/>
  <path d="M61 82 V102 M66 82 V102" stroke="#5a2f14" stroke-width="1.6"/>
  <circle cx="71" cy="92" r="1.9" fill="#ffd772" stroke="none"/>
  <path d="M51 104 h26" stroke="#f0dfbf" stroke-width="2" fill="none"/>
  <rect x="36" y="66" width="16" height="16" rx="2" fill="#ffd772"/>
  <path d="M44 66 v16 M36 74 h16" stroke="#5a2f14" stroke-width="2"/>
  <rect x="74" y="66" width="14" height="16" rx="2" fill="#ffd772"/>
  <path d="M81 66 v16 M74 74 h14" stroke="#5a2f14" stroke-width="2"/>
  <circle cx="64" cy="44" r="6.5" fill="#5a2f14"/>
  <circle cx="64" cy="44" r="4.4" fill="#ffd772" stroke="none"/>
  <path d="M64 40 v8 M60 44 h8" stroke="#5a2f14" stroke-width="1.4"/>
  <path d="M25 61 L64 30 L103 61" fill="none" stroke="#3a1e10" stroke-width="2" opacity="0.5"/>
</g>` },
  { id: 'mine', name: 'Mine / aether mine', kind: 'map_icon', badge: '#5b6472', badge2: '#252b35', fg: '#ffe2a8', accent: '#ffb43a',
    svg: `<g stroke="#1e232c" stroke-opacity="0.6" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
  <polygon points="12,104 20,68 38,40 64,24 92,38 108,66 116,104" fill="#3d4654"/>
  <polygon points="20,68 38,40 64,24 64,58 46,74 40,104 12,104" fill="#586374" stroke="none"/>
  <polygon points="64,24 92,38 108,66 116,104 90,104 80,70 64,58" fill="#2c333f" stroke="none"/>
  <polygon points="24,96 34,58 52,40 64,36 42,64 36,96" fill="#7a879b" opacity="0.8" stroke="none"/>
  <path d="M30 104 V64 a34 34 0 0 1 68 0 V104 H78 V68 a14 14 0 0 0 -28 0 V104 Z" fill="#1a1f28"/>
  <path d="M36 104 V66 a28 28 0 0 1 56 0 V104" fill="none" stroke="#3a4350" stroke-width="3"/>
  <polygon points="64,48 78,74 64,98 50,74" fill="#7fe6ff" stroke="#2c323c" stroke-width="2.5"/>
  <polygon points="64,56 72,74 64,90 56,74" fill="#e8fbff" stroke="none"/>
  <polygon points="64,56 64,74 72,74" fill="#ffffff" opacity="0.7" stroke="none"/>
  <path d="M40 48 H64 V104 H42 Z" fill="#8a5f34"/>
  <rect x="36" y="46" width="32" height="9" rx="2" fill="#b07c42"/>
  <rect x="60" y="44" width="36" height="9" rx="2" fill="#9a6a36"/>
  <rect x="62" y="46" width="6" height="58" fill="#c79654" stroke="none"/>
  <line x1="64" y1="56" x2="64" y2="100" stroke="#5e3d1c" stroke-width="2"/>
  <rect x="18" y="101" width="92" height="8" rx="3" fill="#3a3d46"/>
  <rect x="18" y="101" width="92" height="3" fill="#666c7a" stroke="none"/>
  <rect x="28" y="104" width="8" height="5" fill="#ffb43a" stroke="none"/>
  <rect x="48" y="104" width="8" height="5" fill="#ffb43a" stroke="none"/>
  <rect x="86" y="104" width="8" height="5" fill="#ffb43a" stroke="none"/>
  <polygon points="86,92 94,84 100,90 92,98" fill="#ffb43a"/>
  <polygon points="88,92 94,87 97,90 92,95" fill="#ffe9b0" stroke="none"/>
  <circle cx="30" cy="82" r="3" fill="#7fe6ff" opacity="0.85" stroke="none"/>
  <circle cx="100" cy="74" r="2.5" fill="#7fe6ff" opacity="0.75" stroke="none"/>
</g>` },
  { id: 'church', name: 'Church', kind: 'map_icon', badge: '#5560a8', badge2: '#242a5c', fg: '#fff4e0', accent: '#ffd772',
    svg: `<g stroke="#1e2148" stroke-opacity="0.6" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
  <rect x="76" y="14" width="9" height="40" rx="2" fill="#fff4e0"/>
  <rect x="68" y="22" width="25" height="9" rx="2" fill="#fff4e0"/>
  <rect x="76" y="14" width="4" height="40" fill="#e4d4b6" stroke="none"/>
  <polygon points="70,54 70,104 26,104 26,62 34,54" fill="#e4d6bc"/>
  <polygon points="70,54 88,64 88,104 70,104" fill="#b9a988" stroke="none"/>
  <polygon points="34,54 52,32 70,54" fill="#4a5488"/>
  <polygon points="34,54 52,32 52,54" fill="#6c79b0" stroke="none"/>
  <rect x="82" y="34" width="22" height="70" fill="#fff4e0"/>
  <rect x="96" y="34" width="8" height="70" fill="#cbbd9e" stroke="none"/>
  <polygon points="80,36 93,10 106,36" fill="#404a7e"/>
  <polygon points="80,36 93,10 93,36" fill="#6470a8" stroke="none"/>
  <line x1="93" y1="10" x2="93" y2="2" stroke="#ffd772" stroke-width="2.5"/>
  <line x1="88" y1="6" x2="98" y2="6" stroke="#ffd772" stroke-width="2.5"/>
  <path d="M88 58 a7 7 0 0 1 12 0 v0 h-12 Z" fill="#2a2f63"/>
  <rect x="84" y="62" width="20" height="22" rx="2" fill="#2a2f63"/>
  <path d="M94 62 V84 M84 73 h20" stroke="#6c79b0" stroke-width="2"/>
  <path d="M40 104 V84 a9 9 0 0 1 18 0 V104 Z" fill="#2a2f63"/>
  <path d="M43 104 V84.5 a6 6 0 0 1 12 0 V104 Z" fill="#7b4520" stroke="none"/>
  <line x1="49" y1="85" x2="49" y2="102" stroke="#2a2f63" stroke-width="1.4"/>
  <circle cx="59" cy="66" r="7.5" fill="#ffd772"/>
  <circle cx="59" cy="66" r="4" fill="#4a5488" stroke="none"/>
  <path d="M59 59 v14 M52 66 h14" stroke="#b08a2e" stroke-width="1.6"/>
  <rect x="31" y="68" width="9" height="16" rx="4" fill="#ffd772"/>
  <rect x="31" y="68" width="9" height="6" rx="3" fill="#9fd0ff" stroke="none"/>
  <rect x="15" y="95" width="14" height="9" fill="#d2c3a4"/>
  <rect x="8" y="100" width="24" height="4" fill="#a99a7c"/>
  <rect x="90" y="92" width="26" height="12" fill="#41508f"/>
  <rect x="90" y="92" width="26" height="3" fill="#7182c0" stroke="none"/>
</g>` },
  { id: 'lair', name: 'Boss lair', kind: 'map_icon', badge: '#8a2222', badge2: '#260a0d', fg: '#ffe8d6', accent: '#ff8a2a',
    svg: `<g stroke="#210710" stroke-opacity="0.62" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
  <polygon points="64,14 80,42 74,56 54,56 48,42" fill="#ff8a2a" opacity="0.45" stroke="none"/>
  <polygon points="10,104 18,64 30,38 38,54 44,28 54,48 64,22 74,48 84,28 90,54 98,38 110,64 118,104" fill="#3a2a44"/>
  <polygon points="18,64 30,38 38,54 44,28 54,48 64,22 64,104 10,104" fill="#5c466e" stroke="none"/>
  <polygon points="44,28 54,48 64,22 64,38 54,58 46,48" fill="#8a70a8" stroke="none"/>
  <polygon points="84,28 90,54 98,38 110,64 118,104 64,104 64,22" fill="#2c1e35" stroke="none"/>
  <polygon points="30,104 24,66 42,58 50,78 78,78 86,58 104,66 98,104" fill="#4a3557"/>
  <polygon points="42,104 V84 a22 22 0 0 1 44 0 V104 Z" fill="#150c18"/>
  <path d="M54 104 V86 a10 10 0 0 1 20 0 V104 Z" fill="#ff8a2a" opacity="0.55" stroke="none"/>
  <path d="M58 104 V90 a6 6 0 0 1 12 0 V104 Z" fill="#ffd27a" stroke="none"/>
  <polygon points="42,84 48,94 54,82 60,96 64,84 68,96 74,82 80,94 86,84 86,104 42,104" fill="#150c18"/>
  <polygon points="44,86 50,96 56,84 62,98 64,104 42,104" fill="#21121e" stroke="none"/>
  <line x1="30" y1="58" x2="24" y2="88" stroke="#ff8a2a" stroke-width="2.5" opacity="0.85"/>
  <line x1="98" y1="58" x2="104" y2="88" stroke="#ff8a2a" stroke-width="2.5" opacity="0.85"/>
  <line x1="36" y1="54" x2="40" y2="70" stroke="#ffd27a" stroke-width="1.6" opacity="0.9"/>
  <circle cx="52" cy="68" r="3.6" fill="#ff8a2a" stroke="none"/>
  <circle cx="76" cy="68" r="3.6" fill="#ff8a2a" stroke="none"/>
  <circle cx="52" cy="68" r="1.4" fill="#ffe6b0" stroke="none"/>
  <circle cx="76" cy="68" r="1.4" fill="#ffe6b0" stroke="none"/>
  <polygon points="22,104 34,88 46,104" fill="#6b4a2c"/>
  <polygon points="82,104 94,84 106,104" fill="#6b4a2c"/>
  <circle cx="34" cy="44" r="2" fill="#ffb04a" opacity="0.8" stroke="none"/>
  <circle cx="98" cy="40" r="1.8" fill="#ffb04a" opacity="0.8" stroke="none"/>
  <circle cx="26" cy="74" r="1.6" fill="#ffd27a" opacity="0.8" stroke="none"/>
</g>` },
  { id: 'landmark', name: 'Region landmark', kind: 'map_icon', badge: '#2f8a6e', badge2: '#0f3a34', fg: '#eafff4', accent: '#ffd45a',
    svg: `<g stroke="#0d312c" stroke-opacity="0.6" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
  <circle cx="64" cy="34" r="30" fill="#ffd45a" opacity="0.18" stroke="none"/>
  <circle cx="64" cy="26" r="13" fill="none" stroke="#ffd45a" stroke-width="3.5" opacity="0.9"/>
  <polygon points="64,10 78,46 92,104 36,104 50,46" fill="#eafff4"/>
  <polygon points="64,10 50,46 36,104 58,104 62,48" fill="#ffffff" stroke="none"/>
  <polygon points="64,10 78,46 92,104 70,104 66,48" fill="#9fd0bc" stroke="none"/>
  <polygon points="64,10 70,46 64,62 58,46" fill="#9fe0ff" stroke="none"/>
  <polygon points="64,10 70,46 64,62" fill="#e8fbff" stroke="none"/>
  <polygon points="44,44 52,48 40,104 28,104" fill="#bfe8d6"/>
  <polygon points="84,44 76,48 88,104 100,104" fill="#86b6a4"/>
  <polygon points="50,66 58,70 46,104 32,104" fill="#ffd45a" opacity="0.9"/>
  <polygon points="78,66 70,70 82,104 96,104" fill="#e0a83a" opacity="0.9"/>
  <polygon points="28,104 36,92 52,94 60,104" fill="#3f6b58"/>
  <polygon points="70,104 78,94 92,92 100,104" fill="#2c5042"/>
  <rect x="24" y="102" width="80" height="8" rx="3" fill="#2c5042"/>
  <rect x="24" y="102" width="80" height="2.5" fill="#5c8c74" stroke="none"/>
  <circle cx="30" cy="44" r="2.4" fill="#ffd45a" stroke="none"/>
  <circle cx="100" cy="38" r="2" fill="#9fe0ff" stroke="none"/>
  <circle cx="24" cy="72" r="1.8" fill="#ffd45a" stroke="none"/>
  <circle cx="104" cy="66" r="1.8" fill="#9fe0ff" stroke="none"/>
</g>` },
  { id: 'outpost', name: 'Outpost', kind: 'map_icon', badge: '#7c8a4a', badge2: '#2f3919', fg: '#f6f0d8', accent: '#e0553a',
    svg: `<g stroke="#2a230f" stroke-opacity="0.6" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
  <polygon points="12,104 20,74 28,92 26,104" fill="#e6dfc4"/>
  <polygon points="103,104 102,82 110,64 118,80 116,104" fill="#cfc7aa"/>
  <polygon points="40,104 46,48 82,48 88,104" fill="#f6f0d8"/>
  <polygon points="82,48 94,58 100,104 88,104" fill="#c9c1a2" stroke="none"/>
  <polygon points="38,48 42,30 86,30 90,48" fill="#e9e1c6"/>
  <polygon points="38,48 90,48 86,56 42,56" fill="#b3a988" stroke="none"/>
  <rect x="50" y="64" width="16" height="18" rx="2" fill="#333d1c"/>
  <path d="M58 64 v18 M50 73 h16" stroke="#8b8a54" stroke-width="1.5"/>
  <rect x="70" y="64" width="12" height="18" rx="2" fill="#333d1c"/>
  <path d="M76 64 v18" stroke="#8b8a54" stroke-width="1.5"/>
  <polygon points="64,14 64,30 96,22" fill="#e0553a"/>
  <polygon points="64,14 64,22 84,20" fill="#ff8a6e" stroke="none"/>
  <line x1="64" y1="6" x2="64" y2="30" stroke="#5a4a2a" stroke-width="2.5"/>
  <polygon points="42,88 50,104 42,104" fill="#3f3a22" stroke="none"/>
  <line x1="44" y1="92" x2="58" y2="104" stroke="#5a4f2c" stroke-width="1.6"/>
  <line x1="38" y1="104" x2="30" y2="86" stroke="#8a6a3c" stroke-width="4"/>
  <line x1="90" y1="104" x2="98" y2="84" stroke="#6f5430" stroke-width="4"/>
  <polygon points="26,88 30,80 34,88" fill="#cfc7aa"/>
  <polygon points="96,84 100,76 104,84" fill="#b9b092"/>
  <rect x="24" y="100" width="80" height="9" rx="3" fill="#3a3a1e"/>
  <rect x="24" y="100" width="80" height="2.5" fill="#77743f" stroke="none"/>
  <rect x="54" y="40" width="20" height="5" rx="1.5" fill="#e0553a" stroke="none"/>
  <circle cx="64" cy="22" r="14" fill="#ffb04a" opacity="0.22" stroke="none"/>
</g>` },
];
export function buildIcons() {
  const dir = path.join(GODOT_ROOT, 'icons'); fs.mkdirSync(dir, { recursive: true });
  const manifest = { schema: 'f2-world-b/icons/1', kind: 'map_icons', format: 'SVG 1.1, 128x128 viewBox, no external refs, importable by Godot 4 as Texture2D', generated_by: 'build_icons.mjs', icons: [] };
  for (const ic of ICONS) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128">
  <defs>
    <radialGradient id="bg_${ic.id}" cx="50%" cy="34%" r="78%"><stop offset="0" stop-color="${ic.badge}"/><stop offset="1" stop-color="${ic.badge2}"/></radialGradient>
    <radialGradient id="halo_${ic.id}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${ic.accent}" stop-opacity="0.42"/><stop offset="1" stop-color="${ic.accent}" stop-opacity="0"/></radialGradient>
    <linearGradient id="sheen_${ic.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff" stop-opacity="0.26"/><stop offset="0.5" stop-color="#ffffff" stop-opacity="0.04"/><stop offset="1" stop-color="#000000" stop-opacity="0.28"/></linearGradient>
  </defs>
  <rect x="4" y="4" width="120" height="120" rx="24" fill="url(#bg_${ic.id})"/>
  <circle cx="64" cy="60" r="46" fill="url(#halo_${ic.id})"/>
  <ellipse cx="64" cy="105" rx="38" ry="6.5" fill="#000000" opacity="0.26"/>
  ${ic.svg}
  <rect x="4" y="4" width="120" height="120" rx="24" fill="url(#sheen_${ic.id})"/>
  <rect x="4" y="4" width="120" height="120" rx="24" fill="none" stroke="#f6ecd8" stroke-width="5" stroke-opacity="0.92"/>
  <rect x="9.5" y="9.5" width="109" height="109" rx="19" fill="none" stroke="#000000" stroke-opacity="0.3" stroke-width="2.5"/>
</svg>
`;
    fs.writeFileSync(path.join(dir, `${ic.id}.svg`), svg);
    manifest.icons.push({ id: ic.id, name: ic.name, kind: ic.kind, file: path.join(dir, `${ic.id}.svg`).replace(/\\/g, '/').replace(/^.*?aether\//, 'res://'), format: 'svg', size_px: [128, 128], badge_colors: [ic.badge, ic.badge2], foreground: ic.fg, accent: ic.accent, map_usage: 'billboard/UI marker, scale 24–48 px on minimap, 64 px on world map' });
  }
  manifest.count = manifest.icons.length;
  fs.writeFileSync(path.join(dir, 'icons.json'), JSON.stringify(manifest, null, 2) + '\n');
  return manifest;
}

// ── 2. BOSS PORTRAIT CARDS (layered canvas emblem PNG + matched vector SVG card) ────────────────
const BOSSES = [
  { id: 'ashen_colossus', boss_id: 'ASHEN_COLOSSUS', display: 'Ashen Colossus', ascended: 'Ascended Colossus', tagline: 'Cinder titan of the basalt canyons', bg: ['#2c1610', '#0b0605'], accent: '#ff7a2a', accent2: '#ffc45a', glow: '#ff5a1c', lair: 'lair_hard',
    draw(c) {
      const E = rgb('#ff7a2a'), H = rgb('#ffd27a'), W = rgb('#fff2c4');
      c.ring(256, 232, 206, 198, rgb('#ffb04a'), 0.32);
      for (let k = 0; k < 16; k += 1) { const a = (k * Math.PI) / 8; const r0 = 214, r1 = k % 2 ? 226 : 238; c.line(256 + Math.cos(a) * r0, 232 + Math.sin(a) * r0, 256 + Math.cos(a) * r1, 232 + Math.sin(a) * r1, 2, E, 0.45); }
      c.radial(256, 300, 175, E, 0.2);
      c.ellipse(256, 424, 192, 26, [5, 3, 7], 0.6);
      // back shoulder spikes
      c.poly([[152, 240], [86, 150], [170, 200]], [40, 30, 48], 1, { r: 3, c: [24, 16, 30] });
      c.poly([[360, 240], [426, 150], [342, 200]], [34, 26, 42], 1, { r: 3, c: [24, 16, 30] });
      // arms
      c.poly([[196, 262], [116, 250], [74, 300], [98, 352], [162, 330]], [74, 62, 90]);
      c.poly([[98, 352], [66, 424], [116, 446], [160, 396]], [56, 46, 70]);
      c.poly([[170, 330], [126, 374], [140, 422], [176, 384]], [100, 86, 120], 0.9);
      c.poly([[316, 262], [396, 250], [438, 300], [414, 352], [350, 330]], [50, 40, 64]);
      c.poly([[414, 352], [446, 424], [396, 446], [352, 396]], [38, 30, 50]);
      c.poly([[342, 330], [386, 374], [372, 422], [336, 384]], [76, 64, 96], 0.9);
      // shoulder plates
      c.poly([[150, 266], [118, 234], [176, 222], [214, 254], [186, 300]], [86, 74, 106]);
      c.poly([[362, 266], [394, 234], [336, 222], [298, 254], [326, 300]], [62, 51, 82]);
      c.poly([[150, 266], [118, 234], [176, 222], [196, 244]], [122, 108, 144], 0.85);
      // torso + planes
      c.poly([[166, 432], [146, 332], [190, 244], [256, 216], [322, 244], [366, 332], [346, 432]], [64, 54, 80]);
      c.poly([[166, 432], [146, 332], [190, 244], [232, 226], [228, 432]], [92, 80, 116], 0.92);
      c.poly([[322, 244], [366, 332], [346, 432], [288, 432], [300, 248]], [40, 32, 52], 0.95);
      for (let k = 0; k < 3; k += 1) c.poly([[214, 356 + k * 24], [256, 368 + k * 24], [298, 356 + k * 24], [286, 344 + k * 24], [256, 354 + k * 24], [226, 344 + k * 24]], [44, 36, 58], 0.9, { r: 2, c: [28, 22, 38] });
      // chest core crater
      c.radial(256, 318, 86, E, 0.45); c.radial(256, 318, 48, E, 0.8); c.radial(256, 318, 26, H, 0.95); c.radial(256, 318, 12, W, 1);
      c.ellipse(256, 318, 40, 34, [20, 14, 24], 0.55); c.ring(256, 318, 42, 34, [28, 20, 32], 0.85);
      // fissure cracks
      for (const [a, b, d, e, f, g] of [[256, 318, 212, 366, 196, 402], [256, 318, 300, 356, 330, 398], [256, 318, 250, 380, 246, 430]]) {
        c.line(a, b, d, e, 5, [40, 20, 14], 0.9); c.line(a, b, d, e, 3, E, 0.95); c.line(d, e, f, g, 4, [40, 20, 14], 0.85); c.line(d, e, f, g, 2, H, 0.95);
        c.line(d + (e - b) * 0.3, e + (f - d) * 0.2, f + (e - b) * 0.2, g + 14, 2, H, 0.8);
      }
      c.line(256, 318, 204, 290, 3, [40, 20, 14], 0.8); c.line(256, 318, 204, 290, 1.6, E, 0.9);
      c.line(256, 318, 308, 286, 3, [40, 20, 14], 0.8); c.line(256, 318, 308, 286, 1.6, E, 0.9);
      // neck + curved horns
      c.poly([[228, 250], [284, 250], [276, 272], [236, 272]], [40, 32, 52]);
      c.poly([[216, 184], [176, 150], [144, 96], [168, 92], [198, 138], [232, 164]], [80, 66, 100]);
      c.poly([[168, 92], [144, 96], [156, 120], [178, 112]], [130, 112, 156], 0.9);
      c.poly([[296, 184], [336, 150], [368, 96], [344, 92], [314, 138], [280, 164]], [64, 52, 82]);
      c.poly([[344, 92], [368, 96], [356, 120], [334, 112]], [102, 88, 128], 0.9);
      // helmet + face plates
      c.ellipse(256, 204, 56, 54, [58, 48, 74]);
      c.poly([[200, 200], [214, 158], [256, 146], [256, 252], [214, 248]], [94, 82, 120], 0.95);
      c.poly([[256, 146], [298, 158], [312, 200], [298, 248], [256, 252]], [44, 36, 60], 0.95);
      c.poly([[222, 160], [256, 146], [290, 160], [256, 172]], [124, 108, 148], 0.8);
      c.poly([[256, 126], [276, 158], [256, 178], [236, 158]], [98, 84, 124]);
      c.poly([[226, 224], [286, 224], [278, 250], [256, 260], [234, 250]], [90, 76, 112]);
      c.line(256, 226, 256, 258, 2, [36, 28, 46], 0.8);
      // glowing eyes
      c.radial(234, 204, 22, E, 0.9); c.radial(278, 204, 22, E, 0.9);
      c.poly([[222, 200], [246, 196], [246, 206], [224, 208]], H, 1); c.poly([[266, 196], [290, 200], [288, 208], [266, 206]], H, 1);
      c.poly([[229, 201], [242, 199], [242, 204], [230, 205]], W, 1); c.poly([[270, 199], [283, 201], [282, 205], [270, 204]], W, 1);
      // shoulder spikes
      for (const [x, y, dx, dy] of [[176, 238, -38, -62], [148, 264, -44, -40], [336, 238, 38, -62], [364, 264, 44, -40], [120, 300, -34, -34], [392, 300, 34, -34]]) {
        c.poly([[x - 14, y + 12], [x + dx, y + dy], [x + 14, y + 10]], [94, 80, 116], 1, { r: 2, c: [46, 36, 58] });
        c.line(x, y, x + dx * 0.7, y + dy * 0.7, 1.5, [140, 124, 164], 0.55);
      }
      // rising embers
      c.speckle(48, E, 7, 0.85, 2); c.speckle(22, H, 11, 0.9, 2);
      c.vignette([0, 0, 0], 0.55);
    },
    emblemSvg: `<g>
  <circle cx="256" cy="232" r="202" fill="none" stroke="#ffb04a" stroke-opacity="0.32" stroke-width="8"/>
  <circle cx="256" cy="300" r="175" fill="url(#glow_${'ashen'})"/>
  <ellipse cx="256" cy="424" rx="192" ry="26" fill="#050307" fill-opacity="0.6"/>
  <polygon points="152,240 86,150 170,200" fill="#281e30"/>
  <polygon points="360,240 426,150 342,200" fill="#221a2a"/>
  <polygon points="196,262 116,250 74,300 98,352 162,330" fill="#4a3e5a"/>
  <polygon points="98,352 66,424 116,446 160,396" fill="#382e46"/>
  <polygon points="170,330 126,374 140,422 176,384" fill="#64567a" fill-opacity="0.9"/>
  <polygon points="316,262 396,250 438,300 414,352 350,330" fill="#322840"/>
  <polygon points="414,352 446,424 396,446 352,396" fill="#261e32"/>
  <polygon points="150,266 118,234 176,222 214,254 186,300" fill="#564a6a"/>
  <polygon points="362,266 394,234 336,222 298,254 326,300" fill="#3e3352"/>
  <polygon points="150,266 118,234 176,222 196,244" fill="#7a6c90" fill-opacity="0.85"/>
  <polygon points="166,432 146,332 190,244 256,216 322,244 366,332 346,432" fill="#403650"/>
  <polygon points="166,432 146,332 190,244 232,226 228,432" fill="#5c5074" fill-opacity="0.92"/>
  <polygon points="322,244 366,332 346,432 288,432 300,248" fill="#282034" fill-opacity="0.95"/>
  <circle cx="256" cy="318" r="86" fill="#ff7a2a" fill-opacity="0.3"/>
  <circle cx="256" cy="318" r="48" fill="#ff7a2a" fill-opacity="0.65"/>
  <circle cx="256" cy="318" r="26" fill="#ffd27a" fill-opacity="0.95"/>
  <circle cx="256" cy="318" r="12" fill="#fff2c4"/>
  <polyline points="256,318 212,366 196,402" fill="none" stroke="#ff7a2a" stroke-width="6" stroke-linejoin="round"/>
  <polyline points="256,318 300,356 330,398" fill="none" stroke="#ff7a2a" stroke-width="6" stroke-linejoin="round"/>
  <polyline points="256,318 250,380 246,430" fill="none" stroke="#ffd27a" stroke-width="5" stroke-linejoin="round"/>
  <polyline points="256,318 204,290" fill="none" stroke="#ff7a2a" stroke-width="3"/>
  <polyline points="256,318 308,286" fill="none" stroke="#ff7a2a" stroke-width="3"/>
  <polygon points="228,250 284,250 276,272 236,272" fill="#282034"/>
  <polygon points="216,184 176,150 144,96 168,92 198,138 232,164" fill="#50426a"/>
  <polygon points="168,92 144,96 156,120 178,112" fill="#827096"/>
  <polygon points="296,184 336,150 368,96 344,92 314,138 280,164" fill="#403452"/>
  <polygon points="344,92 368,96 356,120 334,112" fill="#665880"/>
  <ellipse cx="256" cy="204" rx="56" ry="54" fill="#3a304a"/>
  <polygon points="200,200 214,158 256,146 256,252 214,248" fill="#5e5278" fill-opacity="0.95"/>
  <polygon points="256,146 298,158 312,200 298,248 256,252" fill="#2c243c" fill-opacity="0.95"/>
  <polygon points="222,160 256,146 290,160 256,172" fill="#7c6c94" fill-opacity="0.8"/>
  <polygon points="256,126 276,158 256,178 236,158" fill="#62547c"/>
  <polygon points="226,224 286,224 278,250 256,260 234,250" fill="#5a4c70"/>
  <circle cx="234" cy="204" r="22" fill="url(#glow_ashen)"/>
  <circle cx="278" cy="204" r="22" fill="url(#glow_ashen)"/>
  <polygon points="222,200 246,196 246,206 224,208" fill="#ffd27a"/>
  <polygon points="266,196 290,200 288,208 266,206" fill="#ffd27a"/>
  <polygon points="176,238 138,176 190,250" fill="#5e5074" stroke="#2e243c" stroke-width="3"/>
  <polygon points="336,238 374,176 322,250" fill="#5e5074" stroke="#2e243c" stroke-width="3"/>
  <polygon points="148,264 104,224 162,274" fill="#5e5074" stroke="#2e243c" stroke-width="3"/>
  <polygon points="364,264 408,224 350,274" fill="#5e5074" stroke="#2e243c" stroke-width="3"/>
  <circle cx="196" cy="160" r="4" fill="#ff7a2a" fill-opacity="0.8"/>
  <circle cx="330" cy="122" r="3" fill="#ffd27a" fill-opacity="0.85"/>
  <circle cx="286" cy="86" r="2.5" fill="#ff7a2a" fill-opacity="0.8"/>
  <circle cx="224" cy="108" r="2.5" fill="#ffb04a" fill-opacity="0.8"/>
</g>` },
  { id: 'hive_lord', boss_id: 'HIVE_LORD', display: 'The Hive-Lord', ascended: 'Ascended Hive-Lord', tagline: 'Winged swarm-tyrant of the wilds', bg: ['#2a1240', '#090512'], accent: '#c45aff', accent2: '#ff7ad9', glow: '#9b4dff', lair: 'lair_easy',
    draw(c) {
      const M = rgb('#ff5ad0'), MG = rgb('#c45aff'), H = rgb('#ffe0fa'), CN = rgb('#ff7ad9');
      const hex = (cx, cy, r, col, a) => { const pts = []; for (let k = 0; k < 6; k += 1) { const ang = (Math.PI / 3) * k + Math.PI / 6; pts.push([cx + Math.cos(ang) * r, cy + Math.sin(ang) * r]); } c.poly(pts, col, a, { r: 2, c: col }); };
      for (const [hx, hy] of [[52, 120], [84, 174], [38, 232], [462, 110], [436, 170], [476, 232], [72, 360], [444, 352]]) hex(hx, hy, 24, [130, 88, 200], 0.22);
      c.ring(256, 232, 204, 198, MG, 0.4);
      c.radial(256, 250, 192, rgb('#7a3cd0'), 0.26);
      // upper wings
      c.poly([[240, 252], [188, 176], [120, 108], [46, 96], [28, 168], [70, 238], [150, 272]], [68, 36, 112], 0.93);
      c.poly([[74, 128], [136, 160], [196, 226], [232, 248], [164, 254], [94, 214]], [102, 60, 158], 0.5);
      c.poly([[272, 252], [324, 176], [392, 108], [466, 96], [484, 168], [442, 238], [362, 272]], [58, 30, 98], 0.93);
      c.poly([[438, 128], [376, 160], [316, 226], [280, 248], [348, 254], [418, 214]], [88, 50, 138], 0.5);
      for (const [x0, y0, x1, y1] of [[236, 248, 60, 116], [236, 248, 38, 180], [236, 248, 108, 244], [276, 248, 452, 116], [276, 248, 474, 180], [276, 248, 404, 244]]) c.line(x0, y0, x1, y1, 2, [164, 112, 228], 0.5);
      // wing edges highlight
      c.line(240, 252, 46, 96, 2.5, [176, 124, 240], 0.6); c.line(272, 252, 466, 96, 2.5, [150, 104, 214], 0.6);
      // lower wings
      c.poly([[232, 296], [150, 300], [62, 348], [82, 396], [158, 386], [224, 344]], [52, 28, 88], 0.92);
      c.poly([[280, 296], [362, 300], [450, 348], [430, 396], [354, 386], [288, 344]], [44, 24, 76], 0.92);
      c.line(228, 318, 84, 366, 2, [140, 92, 200], 0.5); c.line(284, 318, 428, 366, 2, [120, 78, 176], 0.5);
      // legs
      for (const s of [-1, 1]) {
        const X = (x) => 256 + s * x;
        c.poly([[X(40), 300], [X(76), 322], [X(66), 342], [X(34), 328]], [44, 26, 72]);
        c.poly([[X(64), 356], [X(104), 380], [X(90), 402], [X(52), 386]], [38, 22, 62]);
        c.line(X(40), 300, X(70), 328, 3, [92, 56, 138], 0.8); c.line(X(64), 356, X(96), 390, 3, [80, 48, 122], 0.8);
      }
      // abdomen
      c.ellipse(256, 412, 34, 30, [40, 24, 66]);
      c.ellipse(256, 384, 42, 34, [52, 30, 84]);
      c.ellipse(256, 350, 50, 38, [62, 36, 98]);
      c.ellipse(256, 314, 56, 42, [72, 42, 112]);
      for (const [yy, rr] of [[332, 52], [364, 46], [396, 38], [426, 26]]) c.ellipse(256, yy, rr, 7, [34, 18, 56], 0.85);
      c.ellipse(236, 310, 26, 24, [102, 62, 152], 0.5); c.ellipse(238, 348, 22, 20, [92, 56, 140], 0.42); c.ellipse(240, 382, 18, 16, [82, 48, 128], 0.38);
      // stinger
      c.poly([[256, 440], [270, 468], [256, 496], [242, 468]], [58, 34, 92]);
      c.poly([[256, 452], [263, 470], [256, 488], [249, 470]], [126, 78, 184], 0.8);
      // thorax
      c.ellipse(256, 270, 54, 50, [78, 48, 118]);
      c.poly([[212, 250], [238, 224], [256, 220], [256, 306], [214, 300]], [108, 68, 158], 0.9);
      c.poly([[256, 220], [276, 224], [300, 250], [298, 300], [256, 306]], [54, 32, 84], 0.95);
      c.ring(256, 272, 40, 34, [140, 92, 204], 0.5);
      // chest core
      c.radial(256, 286, 56, MG, 0.5); c.radial(256, 286, 26, M, 0.9); c.radial(256, 286, 11, H, 1);
      for (let k = 0; k < 4; k += 1) { const a = 0.5 + k * 1.57; c.line(256 + Math.cos(a) * 14, 286 + Math.sin(a) * 14, 256 + Math.cos(a) * 40, 286 + Math.sin(a) * 40, 2.5, M, 0.6); }
      // head
      c.ellipse(256, 214, 42, 36, [86, 54, 128]);
      c.poly([[222, 204], [242, 186], [256, 182], [256, 238], [226, 232]], [120, 78, 172], 0.9);
      c.poly([[256, 182], [272, 186], [292, 204], [288, 232], [256, 238]], [60, 36, 92], 0.95);
      c.poly([[236, 234], [250, 244], [246, 262], [232, 250]], [40, 24, 62]);
      c.poly([[276, 234], [262, 244], [266, 262], [280, 250]], [32, 18, 50]);
      // crown horns
      c.poly([[256, 178], [270, 128], [256, 84], [242, 128]], [108, 68, 160], 1, { r: 2, c: [50, 28, 80] });
      c.poly([[256, 100], [262, 132], [256, 160], [250, 132]], [184, 128, 240], 0.8);
      c.poly([[224, 186], [190, 150], [166, 100], [192, 108], [222, 154]], [96, 60, 144]);
      c.poly([[288, 186], [322, 150], [346, 100], [320, 108], [290, 154]], [78, 48, 122]);
      c.poly([[206, 200], [150, 178], [112, 142], [136, 132], [184, 166]], [72, 44, 114]);
      c.poly([[306, 200], [362, 178], [400, 142], [376, 132], [328, 166]], [58, 36, 96]);
      // antennae
      c.line(240, 182, 202, 148, 3, [120, 76, 176], 0.9); c.line(202, 148, 186, 118, 2, M, 0.9);
      c.line(272, 182, 310, 148, 3, [96, 58, 148], 0.9); c.line(310, 148, 326, 118, 2, M, 0.9);
      // compound eyes
      for (const [ex, ey, er] of [[238, 212, 17], [274, 212, 17], [228, 222, 8], [284, 222, 8]]) { c.radial(ex, ey, er, M, 0.95); c.radial(ex, ey, er * 0.45, H, 0.95); }
      c.radial(240, 208, 4, rgb('#ffffff'), 1); c.radial(276, 208, 4, rgb('#ffffff'), 1);
      c.speckle(46, M, 5, 0.85, 2); c.speckle(24, H, 13, 0.9, 2);
      c.vignette([0, 0, 0], 0.55);
      void CN;
    },
    emblemSvg: `<g>
  <g fill="none" stroke="#8258c8" stroke-opacity="0.22" stroke-width="4">
    <polygon points="52,96 69,106 69,126 52,136 35,126 35,106"/><polygon points="84,150 101,160 101,180 84,190 67,180 67,160"/>
    <polygon points="462,86 479,96 479,116 462,126 445,116 445,96"/><polygon points="436,146 453,156 453,176 436,186 419,176 419,156"/>
  </g>
  <circle cx="256" cy="232" r="202" fill="none" stroke="#c45aff" stroke-opacity="0.4" stroke-width="8"/>
  <circle cx="256" cy="250" r="192" fill="url(#glow_hive)"/>
  <ellipse cx="256" cy="428" rx="176" ry="24" fill="#05030a" fill-opacity="0.6"/>
  <polygon points="240,252 188,176 120,108 46,96 28,168 70,238 150,272" fill="#442470" fill-opacity="0.93"/>
  <polygon points="74,128 136,160 196,226 232,248 164,254 94,214" fill="#663c9e" fill-opacity="0.55"/>
  <polygon points="272,252 324,176 392,108 466,96 484,168 442,238 362,272" fill="#3a1e62" fill-opacity="0.93"/>
  <polygon points="438,128 376,160 316,226 280,248 348,254 418,214" fill="#58328a" fill-opacity="0.55"/>
  <polyline points="236,248 60,116" fill="none" stroke="#b07cf0" stroke-opacity="0.6" stroke-width="3"/>
  <polyline points="276,248 452,116" fill="none" stroke="#9668d6" stroke-opacity="0.6" stroke-width="3"/>
  <polygon points="232,296 150,300 62,348 82,396 158,386 224,344" fill="#341c58" fill-opacity="0.92"/>
  <polygon points="280,296 362,300 450,348 430,396 354,386 288,344" fill="#2c184c" fill-opacity="0.92"/>
  <ellipse cx="256" cy="412" rx="34" ry="30" fill="#281842"/>
  <ellipse cx="256" cy="384" rx="42" ry="34" fill="#341e54"/>
  <ellipse cx="256" cy="350" rx="50" ry="38" fill="#3e2462"/>
  <ellipse cx="256" cy="314" rx="56" ry="42" fill="#482a70"/>
  <ellipse cx="256" cy="332" rx="52" ry="7" fill="#221238" fill-opacity="0.85"/>
  <ellipse cx="256" cy="364" rx="46" ry="7" fill="#221238" fill-opacity="0.85"/>
  <ellipse cx="256" cy="396" rx="38" ry="7" fill="#221238" fill-opacity="0.85"/>
  <polygon points="256,440 270,468 256,496 242,468" fill="#3a225c"/>
  <polygon points="256,452 263,470 256,488 249,470" fill="#7e4eb8" fill-opacity="0.8"/>
  <ellipse cx="256" cy="270" rx="54" ry="50" fill="#4e3076"/>
  <polygon points="212,250 238,224 256,220 256,306 214,300" fill="#6c449e" fill-opacity="0.9"/>
  <polygon points="256,220 276,224 300,250 298,300 256,306" fill="#362054" fill-opacity="0.95"/>
  <circle cx="256" cy="286" r="56" fill="#c45aff" fill-opacity="0.26"/>
  <circle cx="256" cy="286" r="26" fill="#ff5ad0" fill-opacity="0.9"/>
  <circle cx="256" cy="286" r="11" fill="#ffe0fa"/>
  <polygon points="256,178 270,128 256,84 242,128" fill="#6c44a0" stroke="#321c50" stroke-width="3"/>
  <polygon points="256,100 262,132 256,160 250,132" fill="#b880f0" fill-opacity="0.8"/>
  <polygon points="224,186 190,150 166,100 192,108 222,154" fill="#603c90"/>
  <polygon points="288,186 322,150 346,100 320,108 290,154" fill="#4e307a"/>
  <polygon points="206,200 150,178 112,142 136,132 184,166" fill="#482c72"/>
  <polygon points="306,200 362,178 400,142 376,132 328,166" fill="#3a2460"/>
  <polyline points="240,182 202,148 186,118" fill="none" stroke="#784cb0" stroke-width="3"/>
  <polyline points="272,182 310,148 326,118" fill="none" stroke="#603c94" stroke-width="3"/>
  <ellipse cx="256" cy="214" rx="42" ry="36" fill="#56367e"/>
  <polygon points="222,204 242,186 256,182 256,238 226,232" fill="#784eac" fill-opacity="0.9"/>
  <polygon points="256,182 272,186 292,204 288,232 256,238" fill="#3c245c" fill-opacity="0.95"/>
  <polygon points="236,234 250,244 246,262 232,250" fill="#281840"/>
  <polygon points="276,234 262,244 266,262 280,250" fill="#201232"/>
  <circle cx="238" cy="212" r="20" fill="url(#glow_hive)"/>
  <circle cx="274" cy="212" r="20" fill="url(#glow_hive)"/>
  <ellipse cx="238" cy="212" rx="12" ry="14" fill="#ff5ad0"/>
  <ellipse cx="274" cy="212" rx="12" ry="14" fill="#ff5ad0"/>
  <circle cx="238" cy="212" r="5" fill="#ffe0fa"/>
  <circle cx="274" cy="212" r="5" fill="#ffe0fa"/>
  <circle cx="88" cy="288" r="3.5" fill="#ff5ad0" fill-opacity="0.85"/>
  <circle cx="430" cy="272" r="3" fill="#ff7ad9" fill-opacity="0.8"/>
  <circle cx="180" cy="214" r="2.5" fill="#c45aff" fill-opacity="0.8"/>
  <circle cx="336" cy="206" r="2.5" fill="#ff5ad0" fill-opacity="0.8"/>
</g>` },
  { id: 'rift_archon', boss_id: 'RIFT_ARCHON', display: 'The Rift-Archon', ascended: 'Ascended Rift-Archon', tagline: 'Prism sovereign of the Ashen Rift', bg: ['#17123f', '#04030d'], accent: '#7a6bff', accent2: '#4fd3ff', glow: '#8a5cff', lair: 'lair_deadly',
    draw(c) {
      const V = rgb('#8a5cff'), C = rgb('#4fd3ff'), H = rgb('#e8e0ff'), W = rgb('#ffffff');
      // prismatic beams
      c.poly([[256, 120], [40, 420], [96, 440]], C, 0.1); c.poly([[256, 120], [472, 420], [416, 440]], V, 0.12);
      c.poly([[256, 120], [176, 440], [220, 450]], V, 0.1); c.poly([[256, 120], [336, 440], [292, 450]], C, 0.1);
      c.radial(256, 210, 220, rgb('#4a3cc0'), 0.28);
      // halo rings + diamond
      c.ring(256, 168, 168, 160, rgb('#6a5cff'), 0.6);
      c.ring(256, 168, 146, 140, C, 0.5);
      c.poly([[256, 16], [414, 168], [256, 320], [98, 168]], [86, 70, 220], 0.35, { r: 3, c: rgb('#9a8cff') });
      for (let k = 0; k < 8; k += 1) { const a = (k * Math.PI) / 4 + Math.PI / 8; c.line(256 + Math.cos(a) * 152, 168 + Math.sin(a) * 152, 256 + Math.cos(a) * 176, 168 + Math.sin(a) * 176, 3, C, 0.65); }
      c.ellipse(256, 430, 172, 22, [4, 3, 12], 0.6);
      c.ring(256, 428, 150, 144, V, 0.5);
      const prism = (x, y, s, c1, c2, gl, ga) => {
        c.radial(x, y, 42 * s, gl, ga);
        c.poly([[x, y - 34 * s], [x + 22 * s, y], [x, y + 34 * s], [x - 22 * s, y]], c1, 0.96, { r: 2, c: c2 });
        c.poly([[x, y - 34 * s], [x + 22 * s, y], [x, y]], c2, 0.92);
        c.poly([[x, y - 34 * s], [x - 22 * s, y], [x, y]], rgb('#e8f4ff'), 0.55);
      };
      for (const [x, y, s, cc] of [[92, 286, 1.05, V], [420, 286, 1.05, C], [144, 136, 0.72, C], [368, 136, 0.72, V], [256, 452, 0.62, V]]) prism(x, y, s, rgb('#4a3ec0'), rgb('#8a72ff'), cc, 0.32);
      // robe
      c.poly([[256, 176], [196, 300], [158, 424], [224, 448], [256, 452], [288, 448], [354, 424], [316, 300]], [34, 28, 92]);
      c.poly([[256, 176], [212, 300], [184, 426], [238, 448], [256, 452]], [76, 64, 162], 0.95);
      c.poly([[256, 176], [300, 300], [328, 426], [274, 448], [256, 452]], [22, 18, 64], 0.95);
      for (const [a, b, d, e] of [[226, 318, 200, 428], [288, 318, 314, 430], [256, 292, 256, 448], [240, 360, 220, 440], [272, 360, 292, 440]]) c.line(a, b, d, e, 2.5, [124, 104, 224], 0.42);
      // mantle
      c.poly([[256, 232], [186, 250], [160, 310], [206, 302], [256, 286], [306, 302], [352, 310], [326, 250]], [48, 40, 120]);
      c.poly([[186, 250], [160, 310], [206, 302], [232, 278]], [90, 76, 182], 0.9);
      c.poly([[256, 232], [282, 278], [306, 302], [326, 250], [312, 240]], [32, 26, 84], 0.9);
      c.poly([[158, 310], [140, 330], [176, 326], [206, 302]], [90, 76, 182], 0.85);
      c.poly([[354, 310], [372, 330], [336, 326], [306, 302]], [44, 36, 108], 0.9);
      // hood
      c.poly([[256, 108], [304, 158], [310, 224], [256, 252], [202, 224], [208, 158]], [42, 36, 110]);
      c.poly([[256, 108], [208, 158], [202, 224], [230, 240], [238, 156]], [86, 74, 172], 0.95);
      c.poly([[256, 108], [304, 158], [310, 224], [282, 240], [274, 156]], [26, 22, 74], 0.95);
      c.poly([[256, 126], [288, 162], [292, 214], [256, 236], [220, 214], [224, 162]], [16, 12, 42]);
      c.ring(256, 180, 62, 56, [110, 92, 232], 0.35);
      // face + rune
      c.radial(240, 190, 16, C, 0.85); c.radial(272, 190, 16, C, 0.85);
      c.ellipse(240, 190, 9, 4, C, 1); c.ellipse(272, 190, 9, 4, C, 1);
      c.radial(240, 190, 3, W, 1); c.radial(272, 190, 3, W, 1);
      c.poly([[256, 148], [264, 162], [256, 176], [248, 162]], C, 0.9);
      // hood crown spikes
      for (const [x, y, dx, dy] of [[256, 110, 0, -48], [220, 132, -34, -36], [292, 132, 34, -36]]) {
        c.poly([[x - 10, y + 8], [x + dx, y + dy], [x + 10, y + 6]], [90, 74, 200], 1, { r: 2, c: rgb('#d8cfff') });
        c.line(x, y, x + dx * 0.72, y + dy * 0.72, 1.5, rgb('#bfe8ff'), 0.6);
      }
      c.radial(256, 60, 26, C, 0.5);
      // chest core + orbit rings
      c.radial(256, 316, 80, V, 0.55); c.radial(256, 316, 42, C, 0.7); c.radial(256, 316, 24, H, 0.95); c.radial(256, 316, 10, W, 1);
      c.poly([[256, 286], [276, 316], [256, 346], [236, 316]], [180, 166, 255], 0.9, { r: 2, c: W });
      c.poly([[256, 286], [276, 316], [256, 316]], C, 0.85); c.poly([[256, 346], [236, 316], [256, 316]], V, 0.8);
      c.ring(256, 316, 66, 62, C, 0.5); c.ring(256, 316, 92, 89, V, 0.4);
      // robe rune lines
      c.line(256, 350, 256, 440, 3, C, 0.55);
      c.poly([[256, 368], [266, 380], [256, 392], [246, 380]], C, 0.75);
      c.poly([[256, 404], [264, 414], [256, 424], [248, 414]], V, 0.75);
      for (const [x, y, s] of [[196, 372, 0.4], [318, 366, 0.44], [190, 250, 0.34], [376, 252, 0.34]]) prism(x, y, s, rgb('#5a4ee0'), rgb('#9a86ff'), C, 0.35);
      c.speckle(46, C, 9, 0.7, 2); c.speckle(26, V, 15, 0.7, 2);
      c.vignette([0, 0, 0], 0.55);
    },
    emblemSvg: `<g>
  <polygon points="256,120 40,420 96,440" fill="#4fd3ff" fill-opacity="0.1"/>
  <polygon points="256,120 472,420 416,440" fill="#8a5cff" fill-opacity="0.12"/>
  <polygon points="256,120 176,440 220,450" fill="#8a5cff" fill-opacity="0.1"/>
  <polygon points="256,120 336,440 292,450" fill="#4fd3ff" fill-opacity="0.1"/>
  <circle cx="256" cy="210" r="220" fill="url(#glow_rift)"/>
  <circle cx="256" cy="168" r="164" fill="none" stroke="#6a5cff" stroke-opacity="0.6" stroke-width="8"/>
  <circle cx="256" cy="168" r="143" fill="none" stroke="#4fd3ff" stroke-opacity="0.5" stroke-width="5"/>
  <polygon points="256,16 414,168 256,320 98,168" fill="none" stroke="#9a8cff" stroke-opacity="0.45" stroke-width="4"/>
  <ellipse cx="256" cy="430" rx="172" ry="22" fill="#04030c" fill-opacity="0.6"/>
  <ellipse cx="256" cy="428" rx="147" ry="10" fill="none" stroke="#8a5cff" stroke-opacity="0.5" stroke-width="6"/>
  <g>
    <polygon points="92,252 115,286 92,320 69,286" fill="#4a3ec0" stroke="#8a72ff" stroke-width="3"/>
    <polygon points="92,252 115,286 92,286" fill="#8a72ff" fill-opacity="0.9"/>
    <polygon points="420,252 443,286 420,320 397,286" fill="#4a3ec0" stroke="#4fd3ff" stroke-width="3"/>
    <polygon points="420,252 443,286 420,286" fill="#9fe0ff" fill-opacity="0.8"/>
    <polygon points="144,112 160,136 144,160 128,136" fill="#4a3ec0" stroke="#4fd3ff" stroke-width="2.5"/>
    <polygon points="144,112 160,136 144,136" fill="#9fe0ff" fill-opacity="0.8"/>
    <polygon points="368,112 384,136 368,160 352,136" fill="#4a3ec0" stroke="#8a72ff" stroke-width="2.5"/>
    <polygon points="368,112 384,136 368,136" fill="#8a72ff" fill-opacity="0.9"/>
    <polygon points="256,431 270,452 256,473 242,452" fill="#4a3ec0" stroke="#8a72ff" stroke-width="2"/>
  </g>
  <polygon points="256,176 196,300 158,424 224,448 256,452 288,448 354,424 316,300" fill="#221c5c"/>
  <polygon points="256,176 212,300 184,426 238,448 256,452" fill="#4c40a2" fill-opacity="0.95"/>
  <polygon points="256,176 300,300 328,426 274,448 256,452" fill="#161240" fill-opacity="0.95"/>
  <polyline points="256,350 256,440" fill="none" stroke="#4fd3ff" stroke-opacity="0.55" stroke-width="4"/>
  <polygon points="256,232 186,250 160,310 206,302 256,286 306,302 352,310 326,250" fill="#302878"/>
  <polygon points="186,250 160,310 206,302 232,278" fill="#5a4cb6" fill-opacity="0.9"/>
  <polygon points="256,232 282,278 306,302 326,250 312,240" fill="#201a54" fill-opacity="0.9"/>
  <polygon points="256,108 304,158 310,224 256,252 202,224 208,158" fill="#2a246e"/>
  <polygon points="256,108 208,158 202,224 230,240 238,156" fill="#564aa8" fill-opacity="0.95"/>
  <polygon points="256,108 304,158 310,224 282,240 274,156" fill="#1a164a" fill-opacity="0.95"/>
  <polygon points="256,126 288,162 292,214 256,236 220,214 224,162" fill="#100c2a"/>
  <polygon points="256,110 256,62 266,118 246,118" fill="#5a4ec8" stroke="#d8cfff" stroke-width="2.5"/>
  <polygon points="220,132 186,96 232,124" fill="#5a4ec8" stroke="#d8cfff" stroke-width="2.5"/>
  <polygon points="292,132 326,96 280,124" fill="#5a4ec8" stroke="#d8cfff" stroke-width="2.5"/>
  <circle cx="240" cy="190" r="16" fill="url(#glow_rift)"/>
  <circle cx="272" cy="190" r="16" fill="url(#glow_rift)"/>
  <ellipse cx="240" cy="190" rx="9" ry="4" fill="#4fd3ff"/>
  <ellipse cx="272" cy="190" rx="9" ry="4" fill="#4fd3ff"/>
  <polygon points="256,148 264,162 256,176 248,162" fill="#4fd3ff"/>
  <circle cx="256" cy="316" r="80" fill="#8a5cff" fill-opacity="0.35"/>
  <circle cx="256" cy="316" r="42" fill="#4fd3ff" fill-opacity="0.55"/>
  <circle cx="256" cy="316" r="24" fill="#e8e0ff" fill-opacity="0.95"/>
  <polygon points="256,286 276,316 256,346 236,316" fill="#b4a6ff" stroke="#ffffff" stroke-width="2.5"/>
  <polygon points="256,286 276,316 256,316" fill="#4fd3ff" fill-opacity="0.85"/>
  <circle cx="256" cy="316" r="64" fill="none" stroke="#4fd3ff" stroke-opacity="0.5" stroke-width="5"/>
  <circle cx="256" cy="316" r="90" fill="none" stroke="#8a5cff" stroke-opacity="0.4" stroke-width="5"/>
  <polygon points="256,368 266,380 256,392 246,380" fill="#4fd3ff" fill-opacity="0.8"/>
  <polygon points="256,404 264,414 256,424 248,414" fill="#8a5cff" fill-opacity="0.8"/>
  <circle cx="182" cy="218" r="3" fill="#4fd3ff" fill-opacity="0.85"/>
  <circle cx="340" cy="164" r="2.5" fill="#8a5cff" fill-opacity="0.85"/>
  <circle cx="120" cy="356" r="3" fill="#8a5cff" fill-opacity="0.8"/>
  <circle cx="398" cy="352" r="2.5" fill="#4fd3ff" fill-opacity="0.8"/>
</g>` },
];
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export function buildPortraits() {
  const dir = path.join(GODOT_ROOT, 'boss_portraits'); fs.mkdirSync(dir, { recursive: true });
  const manifest = { schema: 'f2-world-b/boss_portraits/1', kind: 'boss_portraits', status: 'composed procedural emblem art (512 PNG) + matched vector labelled SVG card', format: 'SVG (framed card with name labels + vector emblem) + PNG 512x512 (emblem art, no text; font-free raster)', generated_by: 'build_icons.mjs', portraits: [] };
  for (const b of BOSSES) {
    const c = new Canvas(512, 512);
    c.vgrad(rgb(b.bg[0]), rgb(b.bg[1]));
    c.radial(256, 250, 330, rgb(b.accent), 0.1);
    // ornamental frame corners
    for (const [x0, y0, x1, y1] of [[20, 20, 492, 20], [492, 20, 492, 492], [492, 492, 20, 492], [20, 492, 20, 20]]) c.line(x0, y0, x1, y1, 3, rgb(b.accent2), 0.7);
    c.ring(256, 256, 232, 224, rgb(b.accent), 0.5);
    b.draw(c);
    // bottom name plate bar (colour band; text lives in the SVG twin)
    c.rect(20, 430, 492, 492, [10, 8, 14], 0.78);
    c.rect(20, 430, 492, 434, rgb(b.accent), 0.92);
    c.rect(20, 488, 492, 492, rgb(b.accent2), 0.82);
    c.rect(38, 452, 120, 462, rgb(b.accent), 0.9);
    c.rect(392, 452, 474, 462, rgb(b.accent2), 0.9);
    // small diamond crest in the plate centre
    c.poly([[256, 446], [268, 458], [256, 470], [244, 458]], rgb(b.accent), 0.9, { r: 1.5, c: rgb(b.accent2), a: 0.8 });
    const png = path.join(dir, `${b.id}.png`); c.png(png);
    // SVG labelled twin with the matching vector emblem
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <defs>
    <radialGradient id="g_${b.id}" cx="50%" cy="42%" r="80%"><stop offset="0" stop-color="${b.bg[0]}"/><stop offset="1" stop-color="${b.bg[1]}"/></radialGradient>
    <radialGradient id="glow_${b.id.split('_')[0]}" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="${b.glow}" stop-opacity="0.55"/><stop offset="1" stop-color="${b.glow}" stop-opacity="0"/></radialGradient>
    <radialGradient id="edge_${b.id}" cx="50%" cy="46%" r="78%"><stop offset="0.72" stop-color="#000000" stop-opacity="0"/><stop offset="1" stop-color="#000000" stop-opacity="0.55"/></radialGradient>
  </defs>
  <rect width="512" height="512" fill="url(#g_${b.id})"/>
  <circle cx="256" cy="250" r="330" fill="${b.accent}" fill-opacity="0.08"/>
  ${b.emblemSvg}
  <rect width="512" height="512" fill="url(#edge_${b.id})"/>
  <rect x="20" y="20" width="472" height="472" fill="none" stroke="${b.accent2}" stroke-opacity="0.7" stroke-width="6"/>
  <rect x="30" y="30" width="452" height="452" fill="none" stroke="${b.accent}" stroke-opacity="0.35" stroke-width="2"/>
  <circle cx="256" cy="256" r="228" fill="none" stroke="${b.accent}" stroke-opacity="0.45" stroke-width="5"/>
  <rect x="20" y="404" width="472" height="88" fill="#08060d" fill-opacity="0.82"/>
  <rect x="20" y="404" width="472" height="5" fill="${b.accent}" fill-opacity="0.92"/>
  <rect x="20" y="486" width="472" height="6" fill="${b.accent2}" fill-opacity="0.82"/>
  <text x="38" y="440" font-family="Georgia, 'Times New Roman', serif" font-size="32" font-weight="700" fill="#fff4e4">${esc(b.display)}</text>
  <text x="38" y="463" font-family="Verdana, Arial, sans-serif" font-size="11.5" fill="${b.accent2}">${b.boss_id} · ${esc(b.tagline)}</text>
  <text x="476" y="432" text-anchor="end" font-family="Verdana, Arial, sans-serif" font-size="10.5" fill="#ffffff" fill-opacity="0.78">ASCENDED: ${esc(b.ascended.toUpperCase())}</text>
  <text x="476" y="463" text-anchor="end" font-family="Verdana, Arial, sans-serif" font-size="9.5" fill="${b.accent}" fill-opacity="0.85">LAIR · ${b.lair}</text>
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
