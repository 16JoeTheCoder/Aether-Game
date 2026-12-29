#!/usr/bin/env node
// render_dwarves.mjs — renders the six dwarf looks with aether/tools/viewer.tscn (--vcol contract)
// and composes frame strips per gameplay clip.
//
//   node assets/tools/asset-pipeline/pairs/e1-dwarves/render_dwarves.mjs [all|quads|clips]
//        [--looks miner,smith,elder,guard,farmer,matron] [--only <clip>]
//
// Outputs (assets/tools/asset-pipeline/pairs/e1-dwarves/renders/):
//   <id>_quad.png              four sides, idle pose, vcol
//   <id>_lod2_quad.png         far LOD (45 m+ / 60 m silhouette check)
//   <id>_clip_<clip>_strip.png 5-frame strip per clip (side view, vcol)
// Run `godot --headless --path aether --import` first if any GLB changed.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

// minimal PNG decode/encode (same scheme as gate/lib_gate.mjs) for strip composition
function decodePng(file) {
  const b = fs.readFileSync(file);
  if (b.readUInt32BE(0) !== 0x89504e47) throw new Error(`${file}: not a PNG`);
  let off = 8, w = 0, h = 0, bitDepth = 8, colorType = 6;
  const idat = [];
  while (off < b.length) {
    const len = b.readUInt32BE(off);
    const type = b.toString('ascii', off + 4, off + 8);
    const data = b.subarray(off + 8, off + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); bitDepth = data[8]; colorType = data[9]; }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    off += 12 + len;
  }
  if (bitDepth !== 8) throw new Error(`${file}: bit depth ${bitDepth} not supported`);
  const ch = { 0: 1, 2: 3, 4: 2, 6: 4 }[colorType];
  const raw = zlib.inflateSync(Buffer.concat(idat));
  const stride = w * ch;
  const out = Buffer.alloc(w * h * ch);
  let prev = Buffer.alloc(stride);
  for (let y = 0; y < h; y += 1) {
    const f = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    const cur = out.subarray(y * stride, (y + 1) * stride);
    for (let x = 0; x < stride; x += 1) {
      const a = x >= ch ? cur[x - ch] : 0, bb = prev[x], c = x >= ch ? prev[x - ch] : 0;
      let v = line[x];
      if (f === 1) v += a;
      else if (f === 2) v += bb;
      else if (f === 3) v += (a + bb) >> 1;
      else if (f === 4) { const p = a + bb - c, pa = Math.abs(p - a), pb = Math.abs(p - bb), pc = Math.abs(p - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? bb : c; }
      cur[x] = v & 255;
    }
    prev = cur;
  }
  return { width: w, height: h, channels: ch, data: out };
}
const CRC_TABLE = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n += 1) { let c = n; for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = (buf) => { let c = 0xffffffff; for (let i = 0; i < buf.length; i += 1) c = CRC_TABLE[(c ^ buf[i]) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const pngChunk = (type, data) => { const out = Buffer.alloc(12 + data.length); out.writeUInt32BE(data.length, 0); out.write(type, 4, 'ascii'); data.copy(out, 8); out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length); return out; };
function encodePng(file, width, height, rgb) {
  const stride = width * 3;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) { raw[y * (stride + 1)] = 0; rgb.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride); }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0); ihdr.writeUInt32BE(height, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), pngChunk('IHDR', ihdr), pngChunk('IDAT', zlib.deflateSync(raw, { level: 9 })), pngChunk('IEND', Buffer.alloc(0))]);
  fs.writeFileSync(file, png);
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const WORKTREE = path.resolve(HERE, '..', '..', '..', '..', '..');
const RENDERS = path.join(HERE, 'renders');
const FRAMES = path.join(RENDERS, '_frames');
const GODOT_ROOT = path.join(WORKTREE, 'aether', 'assets', 'models', 'pairs', 'e1-dwarves');
const GODOT = process.env.GODOT_BIN || 'godot';
const args = process.argv.slice(2);
const mode = args.find((a) => !a.startsWith('--')) || 'all';
const argVal = (flag, def) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : def; };
const looks = argVal('--looks', 'miner,smith,elder,guard,farmer,matron').split(',');
const only = argVal('--only', null);

const RES = 'res://assets/models/pairs/e1-dwarves';
const FRAC = [0.05, 0.25, 0.5, 0.75, 0.95];

function view({ model, out, cam = 'quad', clip = null, time = null, vcol = true }) {
  const a = ['--path', 'aether', 'res://tools/viewer.tscn', '--', '--model', model, '--camera', cam, '--out', out];
  if (clip !== null) a.push('--clip', clip);
  if (time !== null) a.push('--time', String(time));
  if (vcol) a.push('--vcol');
  const r = spawnSync(GODOT, a, { cwd: WORKTREE, encoding: 'utf8', timeout: 120000, shell: process.platform === 'win32' });
  const outText = `${r.stdout || ''}\n${r.stderr || ''}${r.error ? `\nspawn error: ${r.error.message}` : ''}`;
  const shot = outText.split(/\r?\n/).find((l) => l.includes('VIEWER screenshot='));
  if (r.status !== 0 || !shot) {
    console.error(`FAILED viewer ${model} ${clip ?? ''} ${time ?? ''} (status ${r.status})\n${outText}`);
    throw new Error(`viewer failed for ${model}`);
  }
  console.log(`  rendered ${path.basename(out)}${clip ? ` [clip ${clip} t=${Number(time).toFixed(3)}]` : ''}`);
}

function downsample(pngFile, factor) {
  const img = decodePng(pngFile);
  const w = Math.floor(img.width / factor), h = Math.floor(img.height / factor);
  const out = Buffer.alloc(w * h * 3);
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) {
    let r = 0, g = 0, b = 0;
    for (let dy = 0; dy < factor; dy += 1) for (let dx = 0; dx < factor; dx += 1) {
      const sx = Math.min(img.width - 1, x * factor + dx), sy = Math.min(img.height - 1, y * factor + dy);
      const o = (sy * img.width + sx) * img.channels;
      r += img.data[o]; g += img.data[o + 1]; b += img.data[o + 2];
    }
    const n = factor * factor, o = (y * w + x) * 3;
    out[o] = r / n; out[o + 1] = g / n; out[o + 2] = b / n;
  }
  return { w, h, data: out };
}

function strip(id, clip, dur) {
  const frames = [];
  for (let i = 0; i < FRAC.length; i += 1) {
    const t = +(dur * FRAC[i]).toFixed(3);
    const f = path.join(FRAMES, `${id}_${clip}_${i}.png`);
    view({ model: `${RES}/${id}/${id}_lod0.glb`, out: f, cam: 'side', clip, time: t });
    frames.push(f);
  }
  const factor = 3;
  const imgs = frames.map((f) => downsample(f, factor));
  const W = imgs.reduce((s, im) => s + im.w, 0), H = imgs[0].h;
  const buf = Buffer.alloc(W * H * 3);
  let xoff = 0;
  for (const im of imgs) {
    for (let y = 0; y < H; y += 1) im.data.copy(buf, (y * W + xoff) * 3, y * im.w * 3, (y + 1) * im.w * 3);
    for (let y = 0; y < H; y += 1) for (let dx = 0; dx < 2 && xoff + dx < W; dx += 1) { const o = (y * W + xoff + dx) * 3; buf[o] = 18; buf[o + 1] = 20; buf[o + 2] = 24; }
    xoff += im.w;
  }
  encodePng(path.join(RENDERS, `${id}_clip_${clip}_strip.png`), W, H, buf);
  console.log(`  strip ${id}_clip_${clip}_strip.png (${W}x${H})`);
}

fs.mkdirSync(RENDERS, { recursive: true });
fs.mkdirSync(FRAMES, { recursive: true });
const doQuads = mode === 'all' || mode === 'quads';
const doClips = mode === 'all' || mode === 'clips';
for (const look of looks) {
  const id = `dwarf_${look}`;
  const meta = JSON.parse(fs.readFileSync(path.join(GODOT_ROOT, id, `${id}.json`), 'utf8'));
  console.log(`== ${id} ==`);
  if (doQuads) {
    view({ model: `${RES}/${id}/${id}_lod0.glb`, out: path.join(RENDERS, `${id}_quad.png`), cam: 'quad', clip: 'idle', time: +(meta.clips.idle.duration_s * 0.15).toFixed(3) });
    view({ model: `${RES}/${id}/${id}_lod2.glb`, out: path.join(RENDERS, `${id}_lod2_quad.png`), cam: 'quad', clip: 'idle', time: +(meta.clips.idle.duration_s * 0.15).toFixed(3) });
  }
  if (doClips) for (const [clip, cfg] of Object.entries(meta.clips)) {
    if (only && clip !== only) continue;
    strip(id, clip, cfg.duration_s);
  }
}
for (const f of fs.readdirSync(FRAMES)) fs.unlinkSync(path.join(FRAMES, f));
fs.rmdirSync(FRAMES);
console.log('renders done ->', RENDERS);
