#!/usr/bin/env node
// render_creatures.mjs — renders the d-creatures stages with aether/tools/viewer.tscn and composes
// frame strips (native materials: NO --vcol, the emissive crystal accent must stay visible).
//
//   node assets/tools/asset-pipeline/pairs/d-creatures/render_creatures.mjs [all|quads|clips]
//        [--species bull,stag,fox,husky] [--stage 1,2,3] [--only <clip>]
//
// Outputs (assets/tools/asset-pipeline/pairs/d-creatures/renders/):
//   <asset>_quad.png              four sides of the stage (idle pose, native materials)
//   <asset>_lod1_quad.png         far LOD check (same pose)
//   <asset>_dismembered_quad.png  dismemberment proof (collapsed body + static limbs)
//   <asset>_clip_<clip>_strip.png 5-frame strip per gameplay clip (side view, native materials)
// Run `godot --headless --path aether --import` first if any GLB changed.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { WORKTREE, decodePng, encodePng } from '../../gate/lib_gate.mjs';

const HERE = path.dirname(new URL(import.meta.url).pathname);
const RENDERS = path.join(HERE, 'renders');
const FRAMES = path.join(RENDERS, '_frames');
const GODOT_ROOT = path.join(WORKTREE, 'aether', 'assets', 'models', 'pairs', 'd-creatures');
const GODOT = process.env.GODOT_BIN || 'godot';
const args = process.argv.slice(2);
const mode = args.find((a) => !a.startsWith('--')) || 'all';
const argVal = (flag, def) => { const i = args.indexOf(flag); return i >= 0 ? args[i + 1] : def; };
const speciesList = argVal('--species', 'bull,stag,fox,husky').split(',');
const stageList = argVal('--stage', '1,2,3').split(',').map(Number);
const only = argVal('--only', null);

const RES = 'res://assets/models/pairs/d-creatures';
const FRAC = {
  idle: [0.05, 0.28, 0.5, 0.72, 0.95],
  stalk: [0.02, 0.25, 0.5, 0.75, 0.98],
  run: [0.02, 0.25, 0.5, 0.75, 0.98],
  howl: [0.09, 0.24, 0.4, 0.68, 0.93],
  charge: [0.02, 0.25, 0.5, 0.75, 0.98],
  pounce: [0.05, 0.25, 0.45, 0.65, 0.92],
  hit: [0.03, 0.2, 0.4, 0.65, 0.9],
  knockdown: [0.05, 0.22, 0.4, 0.62, 0.85],
  death: [0.05, 0.25, 0.45, 0.7, 0.95],
};

function view({ model, out, cam = 'quad', clip = null, time = null }) {
  const a = ['--path', 'aether', 'res://tools/viewer.tscn', '--', '--model', model, '--camera', cam, '--out', out];
  if (clip !== null) a.push('--clip', clip);
  if (time !== null) a.push('--time', String(time));
  const r = spawnSync(GODOT, a, { cwd: WORKTREE, encoding: 'utf8', timeout: 120000, shell: process.platform === 'win32' });
  const outText = `${r.stdout || ''}\n${r.stderr || ''}${r.error ? `\nspawn error: ${r.error.message}` : ''}`;
  const shot = outText.split(/\r?\n/).find((l) => l.includes('VIEWER screenshot='));
  if (r.status !== 0 || !shot) {
    console.error(`FAILED viewer ${model} ${clip ?? ''} ${time ?? ''} (status ${r.status})\n${outText}`);
    throw new Error(`viewer failed for ${model}`);
  }
  console.log(`  rendered ${path.basename(out)}${clip ? ` [clip ${clip} t=${Number(time).toFixed(3)}]` : ''}`);
}

/** Box-downsample an RGB buffer by an integer factor after decoding. */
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

function strip(assetId, clip, dur) {
  const frames = [];
  for (let i = 0; i < FRAC[clip].length; i += 1) {
    const t = +(dur * FRAC[clip][i]).toFixed(3);
    const f = path.join(FRAMES, `${assetId}_${clip}_${i}.png`);
    view({ model: `${RES}/${assetId}/${assetId}_lod0.glb`, out: f, cam: 'side', clip, time: t });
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
  encodePng(path.join(RENDERS, `${assetId}_clip_${clip}_strip.png`), W, H, buf);
  console.log(`  strip ${assetId}_clip_${clip}_strip.png (${W}x${H})`);
}

fs.mkdirSync(RENDERS, { recursive: true });
fs.mkdirSync(FRAMES, { recursive: true });
const doQuads = mode === 'all' || mode === 'quads';
const doClips = mode === 'all' || mode === 'clips';
for (const sp of speciesList) for (const st of stageList) {
  const id = `${sp}_mutated_s${st}`;
  const meta = JSON.parse(fs.readFileSync(path.join(GODOT_ROOT, id, `${id}.json`), 'utf8'));
  console.log(`== ${id} ==`);
  if (doQuads) {
    view({ model: `${RES}/${id}/${id}_lod0.glb`, out: path.join(RENDERS, `${id}_quad.png`), cam: 'quad', clip: 'idle', time: +(meta.clips.idle.duration * 0.15).toFixed(3) });
    view({ model: `${RES}/${id}/${id}_lod1.glb`, out: path.join(RENDERS, `${id}_lod1_quad.png`), cam: 'quad', clip: 'idle', time: +(meta.clips.idle.duration * 0.15).toFixed(3) });
    view({ model: `${RES}/${id}/${id}_dismembered.glb`, out: path.join(RENDERS, `${id}_dismembered_quad.png`), cam: 'quad' });
  }
  if (doClips) for (const [clip, cfg] of Object.entries(meta.clips)) {
    if (only && clip !== only) continue;
    strip(id, clip, cfg.duration);
  }
}
for (const f of fs.readdirSync(FRAMES)) fs.unlinkSync(path.join(FRAMES, f));
fs.rmdirSync(FRAMES);
console.log('renders done ->', RENDERS);
