#!/usr/bin/env node
// render_gate.mjs — renders the gate assets with aether/tools/viewer.tscn and composes frame strips.
//
//   node assets/tools/asset-pipeline/gate/render_gate.mjs [all|house|wolf|clips] [--only <clip>]
//
// Outputs (assets/tools/asset-pipeline/gate/renders/):
//   house_01_<state>_quad.png          four sides (front / +X side / iso / back) of each state scene
//   house_01_<state>_iso.png           closer 3/4 view (LOD0 detail check)
//   wolf_mutated_idle_quad.png         four sides of the wolf (native materials: glow visible)
//   wolf_mutated_idle_iso.png          close 3/4 view
//   wolf_mutated_lod1_quad.png         far LOD check
//   wolf_mutated_dismembered_quad.png  dismemberment proof (collapsed body + static limbs)
//   wolf_mutated_limbs_quad.png        static limbs GLB
//   wolf_clip_<clip>_strip.png         5-frame strip per gameplay clip (side view, native materials)
// Run `godot --headless --path aether --import` first if any GLB changed.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { HERE, WORKTREE, GATE_MODELS, GODOT_MODELS, decodePng, encodePng } from './lib_gate.mjs';

const RENDERS = path.join(HERE, 'renders');
const FRAMES = path.join(RENDERS, '_frames');
const GODOT = process.env.GODOT_BIN || 'godot';
const args = process.argv.slice(2);
const mode = args.find((a) => !a.startsWith('--')) || 'all';
const onlyIdx = args.indexOf('--only');
const only = onlyIdx >= 0 ? args[onlyIdx + 1] : null;

const HOUSE = 'res://assets/models/pairs/gate/house_01';
const WOLF = 'res://assets/models/pairs/gate/wolf_mutated';

function view({ model, out, cam = 'quad', clip = null, time = null, vcol = false, yaw = null }) {
  const a = ['--path', 'aether', 'res://tools/viewer.tscn', '--', '--model', model, '--camera', cam, '--out', out];
  if (clip !== null) a.push('--clip', clip);
  if (time !== null) a.push('--time', String(time));
  if (vcol) a.push('--vcol');
  if (yaw !== null) a.push('--yaw', String(yaw));
  // godot on Windows is a .cmd shim, so spawn through the shell
  const r = spawnSync(GODOT, a, { cwd: WORKTREE, encoding: 'utf8', timeout: 120000, shell: process.platform === 'win32' });
  const outText = `${r.stdout || ''}\n${r.stderr || ''}${r.error ? `\nspawn error: ${r.error.message}` : ''}`;
  const shot = outText.split(/\r?\n/).find((l) => l.includes('VIEWER screenshot='));
  if (r.status !== 0 || !shot) {
    console.error(`FAILED viewer ${model} ${clip ?? ''} ${time ?? ''} (status ${r.status})\n${outText}`);
    throw new Error(`viewer failed for ${model}`);
  }
  console.log(`  rendered ${path.basename(out)}${clip ? ` [clip ${clip} t=${Number(time).toFixed(3)}]` : ''}`);
  return outText;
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

const CLIPS = {
  idle: { dur: 3.333, frac: [0.05, 0.28, 0.5, 0.72, 0.95] },
  stalk: { dur: 1.067, frac: [0.02, 0.25, 0.5, 0.75, 0.98] },
  run: { dur: 0.567, frac: [0.02, 0.25, 0.5, 0.75, 0.98] },
  howl: { dur: 3.2, frac: [0.09, 0.24, 0.4, 0.68, 0.93] },
  charge: { dur: 0.567, frac: [0.02, 0.25, 0.5, 0.75, 0.98] },
  pounce: { dur: 0.933, frac: [0.05, 0.25, 0.45, 0.65, 0.92] },
  hit: { dur: 0.667, frac: [0.03, 0.2, 0.4, 0.65, 0.9] },
  knockdown: { dur: 1.6, frac: [0.05, 0.22, 0.4, 0.62, 0.85] },
  death: { dur: 1.067, frac: [0.05, 0.25, 0.45, 0.7, 0.95] },
};

async function main() {
  fs.mkdirSync(RENDERS, { recursive: true });
  fs.mkdirSync(FRAMES, { recursive: true });
  const doHouse = mode === 'all' || mode === 'house';
  const doWolf = mode === 'all' || mode === 'wolf';
  const doClips = mode === 'all' || mode === 'clips';

  if (doHouse) {
    for (const state of ['intact', 'damaged', 'destroyed', 'under_construction']) {
      view({ model: `${HOUSE}/house_01_${state}.tscn`, out: path.join(RENDERS, `house_01_${state}_quad.png`), cam: 'quad', vcol: true });
      view({ model: `${HOUSE}/house_01_${state}_lod0.glb`, out: path.join(RENDERS, `house_01_${state}_iso.png`), cam: 'iso', vcol: true });
    }
    // far LOD close-up (asset only) so the simplified state is visible in the review pack
    view({ model: `${HOUSE}/house_01_intact_lod1.glb`, out: path.join(RENDERS, `house_01_intact_lod1_iso.png`), cam: 'iso', vcol: true });
  }

  if (doWolf) {
    view({ model: `${WOLF}/wolf_mutated.tscn`, out: path.join(RENDERS, 'wolf_mutated_idle_quad.png'), cam: 'quad', clip: 'idle', time: 0.5 });
    view({ model: `${WOLF}/wolf_mutated_lod0.glb`, out: path.join(RENDERS, 'wolf_mutated_idle_iso.png'), cam: 'iso', clip: 'idle', time: 0.5 });
    view({ model: `${WOLF}/wolf_mutated_lod1.glb`, out: path.join(RENDERS, 'wolf_mutated_lod1_quad.png'), cam: 'quad', clip: 'idle', time: 0.5 });
    view({ model: `${WOLF}/wolf_mutated_dismembered.glb`, out: path.join(RENDERS, 'wolf_mutated_dismembered_iso.png'), cam: 'iso' });
    view({ model: `${WOLF}/wolf_mutated_dismembered.glb`, out: path.join(RENDERS, 'wolf_mutated_dismembered_quad.png'), cam: 'quad' });
    view({ model: `${WOLF}/wolf_mutated_limbs.glb`, out: path.join(RENDERS, 'wolf_mutated_limbs_quad.png'), cam: 'quad' });
  }

  if (doClips) {
    for (const [clip, cfg] of Object.entries(CLIPS)) {
      if (only && clip !== only) continue;
      const frames = [];
      for (let i = 0; i < cfg.frac.length; i += 1) {
        const t = +(cfg.dur * cfg.frac[i]).toFixed(3);
        const f = path.join(FRAMES, `${clip}_${i}.png`);
        view({ model: `${WOLF}/wolf_mutated_lod0.glb`, out: f, cam: 'side', clip, time: t });
        frames.push(f);
      }
      // compose: 5 frames, each box-downsampled by 3 (1280x800 -> 426x266), laid out in one row
      const factor = 3;
      const imgs = frames.map((f) => downsample(f, factor));
      const W = imgs.reduce((s, im) => s + im.w, 0), H = imgs[0].h;
      const strip = Buffer.alloc(W * H * 3);
      let xoff = 0;
      for (const im of imgs) {
        for (let y = 0; y < H; y += 1) im.data.copy(strip, (y * W + xoff) * 3, y * im.w * 3, (y + 1) * im.w * 3);
        // 2px dark separator
        for (let y = 0; y < H; y += 1) for (let dx = 0; dx < 2 && xoff + dx < W; dx += 1) { const o = (y * W + xoff + dx) * 3; strip[o] = 18; strip[o + 1] = 20; strip[o + 2] = 24; }
        xoff += im.w;
      }
      encodePng(path.join(RENDERS, `wolf_clip_${clip}_strip.png`), W, H, strip);
      console.log(`  strip wolf_clip_${clip}_strip.png (${W}x${H})`);
    }
  }
  // clean temp frames
  for (const f of fs.readdirSync(FRAMES)) fs.unlinkSync(path.join(FRAMES, f));
  fs.rmdirSync(FRAMES);
  console.log('renders done ->', RENDERS);
}

main().catch((e) => { console.error(e); process.exit(1); });
