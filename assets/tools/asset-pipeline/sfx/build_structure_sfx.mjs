#!/usr/bin/env node
// Builds the building state-transition SFX bank (structure_*.wav) for Iron Aether Swarm.
//
// 100% procedural synthesis (CC0 / project-owned, no external samples, no ffmpeg needed to generate):
//   48 kHz, mono, 16-bit PCM, canonical 44-byte RIFF/WAVE header, written directly from Node.
//   Deterministic: every track has its own explicit seed and a per-track mulberry32 PRNG.
//
// DSP base adapted from Deadweight/tools/assets/sfx.mjs (seeded noise, RBJ biquad LPF/HPF/BPF,
// perc/shape envelopes, mix/fade/tone/click/thud/scrape/pitch helpers) and rewritten with explicit
// per-call RNG state, direct PCM writing and a reverb + dust/flutter layer kit.
//
// Usage (from repo root):
//   node assets/tools/asset-pipeline/sfx/build_structure_sfx.mjs                 # generate + QC + manifest + previews
//   node assets/tools/asset-pipeline/sfx/build_structure_sfx.mjs --no-previews   # skip ffmpeg waveform PNGs
//   node assets/tools/asset-pipeline/sfx/build_structure_sfx.mjs --verify-only   # QC existing WAVs only
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const OUT_DIR = path.join(ROOT, 'aether/assets/packs/audio');
const PREVIEW_DIR = path.join(HERE, 'previews');
const MANIFEST_PATH = path.join(HERE, 'sfx_structure_manifest.json');

const SR = 48000;
const ARGS = new Set(process.argv.slice(2));
const VERIFY_ONLY = ARGS.has('--verify-only');
const NO_PREVIEWS = ARGS.has('--no-previews');

// Duration gates (seconds) per family, from the transition pass brief.
const BOUNDS = {
  burst: [1.8, 2.4],
  rumble: [2.6, 3.0],
  debris: [1.2, 1.8],
  damage: [0.55, 0.8],
  build_complete: [1.2, 1.6],
  repair: [0.9, 1.2],
};

// ---------------------------------------------------------------------------
// Seeded PRNG (mulberry32). No hidden global state.
// ---------------------------------------------------------------------------
function makeRng(seed) {
  let a = seed >>> 0;
  const unit = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    unit,
    bi: () => unit() * 2 - 1,
    range: (lo, hi) => lo + (hi - lo) * unit(),
    int: (n) => Math.floor(unit() * n),
    pick: (arr) => arr[Math.floor(unit() * arr.length)],
  };
}

// ---------------------------------------------------------------------------
// Pure DSP helpers (adapted from Deadweight/tools/assets/sfx.mjs)
// ---------------------------------------------------------------------------
const buf = (sec) => new Float32Array(Math.max(1, Math.round(sec * SR)));
const noiseN = (n, rng) => {
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = rng.bi();
  return out;
};
const noise = (sec, rng) => noiseN(Math.max(1, Math.round(sec * SR)), rng);

const peak = (x) => {
  let m = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    if (a > m) m = a;
  }
  return m;
};
const norm = (x) => {
  const p = peak(x) || 1;
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = x[i] / p;
  return out;
};

// RBJ biquad; `f` may be a function of time in seconds (coefficients update every 32 samples).
function biquad(x, type, f, q = 0.7071) {
  const y = new Float32Array(x.length);
  const dynamic = typeof f === 'function';
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0, b0 = 0, b1 = 0, b2 = 0, a0 = 1, a1 = 0, a2 = 0;
  const update = (t) => {
    const freq = Math.min(SR * 0.45, Math.max(8, dynamic ? f(t) : f));
    const w = (2 * Math.PI * freq) / SR;
    const c = Math.cos(w), al = Math.sin(w) / (2 * q);
    if (type === 'lp') [b0, b1, b2] = [(1 - c) / 2, 1 - c, (1 - c) / 2];
    else if (type === 'hp') [b0, b1, b2] = [(1 + c) / 2, -(1 + c), (1 + c) / 2];
    else [b0, b1, b2] = [al, 0, -al]; // bp
    [a0, a1, a2] = [1 + al, -2 * c, 1 - al];
  };
  for (let i = 0; i < x.length; i++) {
    if (i === 0 || (dynamic && i % 32 === 0)) update(i / SR);
    const o = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = o;
    y[i] = o;
  }
  return y;
}

const shape = (x, env) => {
  const y = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) y[i] = x[i] * env(i / SR);
  return y;
};
const perc = (attack, decay) => (t) => (t <= 0 ? 0 : t < attack ? t / attack : Math.exp(-(t - attack) / decay));

// Inverse exponential decay swell: rises as (t/attack)^p to 1 at `attack`, then decays.
const swell = (attack, decay, p = 1.35) => (t) => (t <= 0 ? 0 : t < attack ? Math.pow(t / attack, p) : Math.exp(-(t - attack) / decay));

function addAt(dst, sig, atSec, gain = 1) {
  const o = Math.round(atSec * SR);
  const end = Math.min(dst.length, o + sig.length);
  for (let i = Math.max(0, -o); i < end - o; i++) dst[o + i] += sig[i] * gain;
  return dst;
}

// mix([[signal, atSeconds, gain], ...], seconds)
function mix(layers, sec) {
  const n = sec != null ? Math.max(1, Math.round(sec * SR)) : Math.max(...layers.map(([s, at = 0]) => Math.round(at * SR) + s.length));
  const out = new Float32Array(n);
  for (const [s, at = 0, g = 1] of layers) addAt(out, s, at, g);
  return out;
}

// Linear in / smoothstep out. Last sample is exactly 0.
function fade(x, inS, outS) {
  const n = x.length;
  const a = Math.max(1, Math.round(inS * SR));
  const b = Math.max(2, Math.round(outS * SR));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    let g = 1;
    if (i < a) g *= i / a;
    const rem = n - 1 - i;
    if (rem < b) {
      const u = rem / b;
      g *= u * u * (3 - 2 * u);
    }
    out[i] = x[i] * g;
  }
  out[n - 1] = 0;
  return out;
}

// Linear-interpolating resampler (rate > 1 = faster/higher, shorter).
function pitchShift(x, rate) {
  const n = Math.max(1, Math.floor((x.length - 1) / rate));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const p = i * rate;
    const k = Math.floor(p);
    const frac = p - k;
    out[i] = x[k] + ((x[k + 1] ?? 0) - x[k]) * frac;
  }
  return out;
}

// Sine oscillator with optional frequency/amplitude functions of time.
function tone(sec, f, env, phase = 0) {
  const n = Math.max(1, Math.round(sec * SR));
  const out = new Float32Array(n);
  let ph = phase;
  const ffn = typeof f === 'function' ? f : () => f;
  for (let i = 0; i < n; i++) {
    const t = i / SR;
    ph += (2 * Math.PI * ffn(t)) / SR;
    out[i] = Math.sin(ph) * env(t);
  }
  return out;
}

// Low-rate random amplitude flutter in [1-depth, 1+depth] (dust granularity / rumble wobble).
function flutter(n, rng, rate = 22, depth = 0.28) {
  const ctl = norm(biquad(noiseN(n, rng), 'lp', rate, 0.6));
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = 1 + depth * ctl[i];
  return out;
}

// Short band-passed noise transient (template click).
function click(freq, decay, q, rng) {
  return norm(shape(biquad(noise(decay * 7 + 0.004, rng), 'bp', freq, q), perc(0.0004, decay)));
}

// Low thud: low-passed noise burst (template thud).
function thud(freq, decay, rng) {
  return norm(shape(biquad(noise(decay * 6 + 0.004, rng), 'lp', freq, 0.9), perc(0.0015, decay)));
}

// Band-limited grain with gritty flutter (template scrape).
function scrape(sec, freq, q, rng) {
  const base = norm(biquad(noise(sec, rng), 'bp', freq, q));
  const n = base.length;
  const fl = flutter(n, rng, 34, 0.35);
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = base[i] * Math.sin((Math.PI * i) / n) * fl[i];
  return out;
}

// Stable Schroeder reverb (4 parallel combs + 2 series allpass) for light debris tails.
function reverb(x, { rt60 = 0.5, wet = 0.2 } = {}) {
  const combDelays = [0.0297, 0.0371, 0.0411, 0.0437];
  const sum = new Float32Array(x.length);
  for (const d of combDelays) {
    const len = Math.max(1, Math.round(d * SR));
    const line = new Float32Array(len);
    const g = Math.pow(10, (-3 * d) / rt60);
    let idx = 0;
    for (let i = 0; i < x.length; i++) {
      const y = x[i] + g * line[idx];
      line[idx] = y;
      idx = (idx + 1) % len;
      sum[i] += y * 0.25;
    }
  }
  let w = sum;
  for (const d of [0.005, 0.0017]) {
    const len = Math.max(1, Math.round(d * SR));
    const xb = new Float32Array(len);
    const yb = new Float32Array(len);
    const g = 0.5;
    const out = new Float32Array(w.length);
    let idx = 0;
    for (let i = 0; i < w.length; i++) {
      const dx = xb[idx], dy = yb[idx];
      const y = -g * w[i] + dx + g * dy;
      xb[idx] = w[i];
      yb[idx] = y;
      idx = (idx + 1) % len;
      out[i] = y;
    }
    w = out;
  }
  const out = new Float32Array(x.length);
  for (let i = 0; i < x.length; i++) out[i] = x[i] + wet * w[i];
  return out;
}

// ---------------------------------------------------------------------------
// Structure sound components
// ---------------------------------------------------------------------------

// Sub/low thud with a downward pitch sweep and low-passed air burst.
function boom(freq, decay, rng) {
  const dur = decay * 6.5;
  const body = tone(
    dur,
    (t) => freq * (1 + 0.55 * Math.exp(-t / (decay * 0.5))),
    (t) => Math.min(1, t / 0.0012) * Math.exp(-t / decay),
  );
  const air = shape(biquad(noise(dur, rng), 'lp', freq * 2.7, 0.85), perc(0.001, decay * 0.72));
  return norm(mix([[body, 0, 1], [air, 0, 0.8]], dur));
}

// Wooden snap/crack: bright band-pass snap + splinter hiss + damped body knock.
function woodCrack(decay, pitch, rng) {
  const dur = decay * 6 + 0.012;
  const snap = shape(biquad(noise(dur, rng), 'bp', 1500 * pitch, 1.1), perc(0.0003, decay * 0.55));
  const splinter = shape(biquad(noise(dur, rng), 'hp', 2550 * pitch, 0.8), perc(0.0005, decay * 0.38));
  const body = tone(
    dur,
    (t) => 310 * pitch * (1 + 0.35 * Math.exp(-t / (decay * 0.4))),
    (t) => Math.min(1, t / 0.0008) * Math.exp(-t / (decay * 1.5)),
  );
  const knock = shape(biquad(noise(dur, rng), 'bp', 640 * pitch, 2.2), perc(0.0005, decay * 1.1));
  return norm(mix([[snap, 0, 1], [splinter, 0, 0.45], [body, 0, 0.55], [knock, 0, 0.6]], dur));
}

// Wooden knock / hammer-on-timber: damped modes + click + short body air.
function woodKnock(pitch, rng, decay = 0.045) {
  const dur = decay * 6 + 0.012;
  const modes = [
    [1, 1],
    [2.35, 0.42],
    [3.75, 0.22],
    [5.2, 0.12],
  ].map(([m, g], k) => [
    tone(dur, pitch * m, (t) => Math.min(1, t / 0.0006) * Math.exp(-t / (decay * (1.0 - 0.12 * k)))),
    0,
    g,
  ]);
  const clickL = click(1250 * (pitch / 220), 0.004, 1.3, rng);
  const airL = shape(biquad(noise(dur, rng), 'bp', 520 * (pitch / 220), 0.9), perc(0.0008, decay * 0.7));
  return norm(mix([...modes, [clickL, 0, 0.7], [airL, 0, 0.5]], dur));
}

const woodTick = (pitch, rng, decay = 0.014) => woodKnock(pitch, rng, decay);

// Stone crack: crisp high crack + mid crunch + low grit + short body thump.
function stoneCrack(decay, pitch, rng) {
  const dur = decay * 7 + 0.012;
  const crack = shape(biquad(noise(dur, rng), 'bp', 2100 * pitch, 0.9), perc(0.0003, decay * 0.55));
  const crunch = shape(biquad(noise(dur, rng), 'bp', 780 * pitch, 1.6), perc(0.0006, decay * 1.3));
  const grit = shape(biquad(noise(dur, rng), 'lp', 300 * pitch, 0.8), perc(0.001, decay * 1.8));
  const body = tone(
    dur,
    (t) => 165 * pitch * (1 + 0.25 * Math.exp(-t / (decay * 0.5))),
    (t) => Math.min(1, t / 0.0008) * Math.exp(-t / (decay * 1.2)),
  );
  return norm(mix([[crack, 0, 1], [crunch, 0, 0.85], [grit, 0, 0.55], [body, 0, 0.4]], dur));
}

// Small stone/pebble clack.
function stoneTick(pitch, rng, bright = 1, decay = 0.006) {
  const dur = decay * 6 + 0.012;
  return norm(
    mix(
      [
        [click(2400 * pitch * bright, decay * 0.55, 1.6, rng), 0, 1],
        [click(900 * pitch, decay * 1.2, 1.2, rng), 0.0006, 0.6],
        [shape(biquad(noise(dur, rng), 'lp', 320 * pitch, 0.8), perc(0.0006, decay * 1.5)), 0, 0.35],
      ],
      dur,
    ),
  );
}

// Cluster of staggered stone cracks/ticks (rubble crunch).
function crunchCluster(rng, span = 0.04, count = 5, pitch = 1) {
  const out = new Float32Array(Math.round((span + 0.1) * SR));
  for (let i = 0; i < count; i++) {
    const t = (i / count) * span + rng.range(0, span / count) * 0.8;
    const p = pitch * rng.range(0.75, 1.35);
    const sig = rng.unit() < 0.5
      ? stoneCrack(rng.range(0.008, 0.02), p, rng)
      : stoneTick(p, rng, rng.range(0.85, 1.2), rng.range(0.004, 0.011));
    addAt(out, sig, t, rng.range(0.55, 1.0));
  }
  return norm(out);
}

// Broadband dust rush: low-mid roar + mid rush + upper hiss, granular flutter, swell envelope.
// Peak-normalised to 1 at ~peakAt.
function dustSwell({ dur, peakAt, decay, bright = 1, rng, flutterRate = 20, flutterDepth = 0.28 }) {
  const n = Math.max(1, Math.round(dur * SR));
  const envLo = swell(peakAt, decay);
  const envHi = swell(peakAt * 0.92, decay * 0.72);
  const fl = flutter(n, rng, flutterRate, flutterDepth);
  const layers = [
    { x: biquad(biquad(noiseN(n, rng), 'hp', 65, 0.7), 'lp', 480 * bright, 0.78), e: envLo, g: 1.0 },
    { x: biquad(noiseN(n, rng), 'bp', 1080 * bright, 0.68), e: envLo, g: 0.62 },
    { x: biquad(biquad(noiseN(n, rng), 'hp', 3400 * bright), 'lp', 9500, 0.7), e: envHi, g: 0.2 * bright },
  ];
  const out = new Float32Array(n);
  for (const { x, e, g } of layers) {
    for (let i = 0; i < n; i++) out[i] += x[i] * e(i / SR) * fl[i] * g;
  }
  // Soft saturation (drive 2.1) fills out the noise RMS without clipping — a dense dust roar
  // that masks a state swap far better than sparse un-saturated noise at the same peak.
  const unit = norm(out);
  const sat = new Float32Array(n);
  for (let i = 0; i < n; i++) sat[i] = Math.tanh(2.1 * unit[i]);
  return norm(sat);
}

// Metallic ratchet tooth click.
function ratchetClick(pitch, rng) {
  const dur = 0.07;
  return norm(
    mix(
      [
        [click(3100 * pitch, 0.0022, 2.2, rng), 0, 1.0],
        [click(1450 * pitch, 0.004, 1.4, rng), 0.0008, 0.55],
        [tone(dur, 1900 * pitch, (t) => Math.min(1, t / 0.0004) * Math.exp(-t / 0.009)), 0, 0.28],
        [tone(dur, 780 * pitch, (t) => Math.min(1, t / 0.0008) * Math.exp(-t / 0.016)), 0, 0.22],
      ],
      dur,
    ),
  );
}

// Wooden plank slap/clatter: low timber knock + dusty slap.
function plankHit(pitch, rng) {
  return norm(
    mix(
      [
        [woodKnock(150 * pitch, rng, 0.055), 0, 1],
        [stoneTick(0.55 * pitch, rng, 0.8, 0.012), 0.001, 0.35],
      ],
      0.5,
    ),
  );
}

// ---------------------------------------------------------------------------
// Track builders
// ---------------------------------------------------------------------------

// Primary dust mask for the `* → destroyed` (and staged) state swap.
// Sharp thud + stone crack in the first ~50 ms; broadband dust swell peaks ~0.14-0.19 s
// and dominates through 0.10-0.50 s; wood roof-member cracks + stone crunch; dusty tail + debris ticks.
function buildBurst(p, rng) {
  const {
    dur,
    pitch = 1,
    thudFreq,
    thudDecay = 0.085,
    dustPeakAt,
    dustDecay,
    bright = 1,
    woodTimes = [],
    crunchTimes = [],
    tickCount = 12,
    tickStart = 0.42,
    dustGain = 1.06,
    hitGain = 1,
  } = p;
  const layers = [];

  // 1. Primary impact inside the first ~50 ms.
  layers.push([boom(thudFreq, thudDecay, rng), 0, 1.25 * hitGain]);
  layers.push([stoneCrack(0.026, 1.05 * pitch, rng), 0, 1.0 * hitGain]);
  layers.push([woodCrack(0.022, 1.12 * pitch, rng), 0.003, 0.58 * hitGain]);

  // 2. Secondary collapse thud.
  layers.push([boom(thudFreq * 0.86, 0.11, rng), 0.065, 0.55]);

  // 3. Stone crunch clusters.
  for (const t of crunchTimes) {
    layers.push([crunchCluster(rng, 0.035, 4 + rng.int(3), 0.85 * pitch), t, 0.5]);
  }

  // 4. Wooden roof-member cracks, tapering into the tail.
  woodTimes.forEach((t, i) => {
    const fall = 1 - 0.62 * (i / Math.max(1, woodTimes.length - 1));
    layers.push([woodCrack(0.02 + rng.range(0, 0.012), (0.92 + rng.range(0, 0.22)) * pitch, rng), t, 0.62 * fall]);
  });

  // 5. Dust swell — the mask over the swap window (0.10-0.50 s).
  const dust = dustSwell({ dur, peakAt: dustPeakAt, decay: dustDecay, bright, rng });
  const dustGate = shape(dust, (t) => 1 - Math.pow(Math.min(1, Math.max(0, (t - (dur - 0.36)) / 0.36)), 2));
  layers.push([dustGate, 0.004, dustGain]);

  // 6. Low dust tail rumble.
  const tailEnv = swell(dustPeakAt * 1.2, dustDecay * 1.45);
  const tailNoise = norm(shape(biquad(biquad(noise(dur, rng), 'hp', 34, 0.7), 'lp', 150 * bright, 0.8), tailEnv));
  layers.push([tailNoise, 0.01, 0.42]);

  // 7. Sparse debris ticks in the decaying tail.
  const ticks = new Float32Array(Math.round(dur * SR));
  for (let k = 0; k < tickCount; k++) {
    const frac = (k + rng.range(0.1, 0.9)) / tickCount;
    const t = tickStart + (dur - tickStart - 0.24) * Math.pow(frac, 1.18);
    const level = 0.32 * Math.pow(1 - frac, 1.25) + 0.06;
    const sig = rng.unit() < 0.32
      ? woodTick(rng.range(150, 270) * pitch, rng, rng.range(0.012, 0.028))
      : stoneTick(rng.range(0.9, 1.5) * pitch, rng, rng.range(0.8, 1.2), rng.range(0.0035, 0.009));
    addAt(ticks, sig, t, level * rng.range(0.8, 1.15));
  }
  layers.push([ticks, 0, 1]);

  // 8. A couple of settled crumbles at the very end of the dust.
  layers.push([crunchCluster(rng, 0.03, 3, 0.75 * pitch), dur * 0.62, 0.1]);
  layers.push([stoneTick(1.25 * pitch, rng, 0.9, 0.004), dur * 0.8, 0.08]);

  return mix(layers, dur);
}

// Sub rumble bed for camera-shake / collapse layer. Slow build + decay, onset within ~2 ms.
function buildRumble(p, rng) {
  const { dur, subFreq, subFreqEnd, buildAt, tau, bright = 1, grit = 0.16 } = p;
  const env = (t) => {
    const a = 0.0015;
    if (t <= 0) return 0;
    if (t < a) return 0.24 * (t / a);
    if (t < buildAt) return 0.24 + 0.76 * Math.pow((t - a) / (buildAt - a), 1.25);
    return Math.exp(-(t - buildAt) / tau);
  };
  const f1 = (t) => subFreq + (subFreqEnd - subFreq) * Math.pow(t / dur, 0.85);
  const f2 = (t) => f1(t) * 1.5 + 0.4 * Math.sin(2 * Math.PI * 0.31 * t);
  const f3 = (t) => f1(t) * 2.01 - 0.3 * Math.sin(2 * Math.PI * 0.23 * t + 1);

  const s1 = tone(dur, f1, env);
  const s2 = tone(dur, f2, (t) => env(t) * 0.42);
  const s3 = tone(dur, f3, (t) => env(t) * 0.16);

  const subNoise = norm(shape(biquad(noise(dur, rng), 'lp', 62, 0.75), env));
  const body = norm(
    shape(
      biquad(biquad(noise(dur, rng), 'hp', 70, 0.7), 'lp', 230 * bright, 0.9),
      (t) => env(t) * (0.75 + 0.25 * Math.sin(2 * Math.PI * 0.8 * t + 0.5)),
    ),
  );
  const mod = norm(biquad(noise(dur, rng), 'lp', 11, 0.8));
  const gritRaw = shape(biquad(biquad(noise(dur, rng), 'hp', 160, 0.7), 'lp', 760 * bright, 0.8), (t) => Math.pow(env(t), 1.6));
  const gritLayer = gritRaw.map((v, i) => v * Math.pow(Math.max(0, 0.55 + 0.45 * mod[i]), 2.2));
  const gritNorm = norm(gritLayer);

  // Moving rubble crackle bursts in the middle of the build (sparse, seed-driven).
  const crackle = new Float32Array(Math.round(dur * SR));
  for (let i = 0; i < 10; i++) {
    const t = buildAt * 0.35 + rng.unit() * (dur * 0.62);
    const sig = rng.unit() < 0.5
      ? stoneTick(rng.range(0.6, 1.15), rng, 0.65, rng.range(0.006, 0.014))
      : woodKnock(rng.range(95, 160), rng, rng.range(0.02, 0.04));
    addAt(crackle, sig, t, rng.range(0.1, 0.28));
  }

  return mix(
    [
      [s1, 0, 1.0],
      [s2, 0, 0.42],
      [s3, 0, 0.16],
      [subNoise, 0, 0.62],
      [body, 0, 0.42],
      [gritNorm, 0, grit],
      [crackle, 0, 0.1],
    ],
    dur,
  );
}

// Post-collapse rubble clatter: staggered stone / wood / plank hits, tumbling pebbles, light reverb tail.
function buildDebris(p, rng) {
  const { dur, mainTimes, pitch = 1, pebbleClusters = [], reverbRt = 0.5, reverbMix = 0.2 } = p;
  const dry = new Float32Array(Math.round(dur * SR));

  for (const { t, kind, gain = 1, p: pm = 1 } of mainTimes) {
    const pitchMul = pitch * pm;
    let sig;
    if (kind === 'wood') sig = woodKnock(rng.range(150, 250) * pitchMul, rng, rng.range(0.03, 0.055));
    else if (kind === 'plank') sig = plankHit(pitchMul, rng);
    else if (kind === 'stone_lg') {
      sig = norm(
        mix(
          [
            [stoneCrack(0.024, 1.0 * pitchMul, rng), 0, 1],
            [boom(105 * pitchMul, 0.045, rng), 0, 0.55],
          ],
          0.4,
        ),
      );
    } else sig = stoneTick(rng.range(0.9, 1.35) * pitchMul, rng, rng.range(0.85, 1.15), rng.range(0.005, 0.011));
    addAt(dry, sig, t, gain * rng.range(0.85, 1.05));
  }

  // Tumbling pebbles: small decelerating clusters.
  for (const start of pebbleClusters) {
    const count = 3 + rng.int(3);
    let t = start;
    for (let i = 0; i < count; i++) {
      const sig = stoneTick(rng.range(1.1, 1.7) * pitch, rng, rng.range(0.8, 1.25), rng.range(0.0022, 0.006));
      addAt(dry, sig, t, 0.22 * Math.pow(0.82, i));
      t += rng.range(0.028, 0.075) * (1 - 0.14 * i);
    }
  }

  // Low dusty bed under the clatter.
  const bedEnv = (t) => Math.min(1, t / 0.02) * Math.exp(-t / (dur * 0.34));
  const bed = norm(shape(biquad(biquad(noise(dur, rng), 'hp', 180, 0.7), 'lp', 2400, 0.7), bedEnv));
  const dryMix = mix([[dry, 0, 1], [bed, 0, 0.045]], dur);
  return reverb(dryMix, { rt60: reverbRt, wet: reverbMix });
}

// `intact → damaged` impact: wood splinter crack + stone crunch + solid thud + short dust puff.
function buildDamage(p, rng) {
  const {
    dur,
    thudFreq,
    pitch = 1,
    dustDecay = 0.16,
    splinterTimes = [0, 0.016, 0.042],
    crunchTimes = [0.004, 0.03],
  } = p;
  const layers = [];
  layers.push([boom(thudFreq, 0.075, rng), 0, 1.2]);
  layers.push([woodCrack(0.028, 1.0 * pitch, rng), 0, 0.95]);
  layers.push([stoneCrack(0.03, 1.08 * pitch, rng), 0.002, 0.85]);
  for (const t of splinterTimes.slice(1)) {
    layers.push([woodCrack(0.014 + rng.range(0, 0.008), rng.range(0.9, 1.2) * pitch, rng), t, 0.5]);
  }
  for (const t of crunchTimes) layers.push([crunchCluster(rng, 0.026, 4, 0.95 * pitch), t, 0.5]);

  const dustDur = Math.min(dur - 0.02, 0.5);
  const puff = dustSwell({ dur: dustDur, peakAt: 0.035, decay: dustDecay, bright: 1.02, rng, flutterRate: 26, flutterDepth: 0.24 });
  layers.push([puff, 0.008, 0.82]);

  const tail = norm(
    shape(biquad(biquad(noise(dur, rng), 'hp', 45, 0.7), 'lp', 260, 0.8), (t) => Math.min(1, t / 0.004) * Math.exp(-t / 0.16)),
  );
  layers.push([tail, 0.01, 0.35]);

  [[0.13, 0.16], [0.22, 0.11], [0.34, 0.07]].forEach(([t, g]) => {
    if (t < dur - 0.1) layers.push([stoneTick(rng.range(1.0, 1.5) * pitch, rng, 1.0, 0.006), t, g]);
  });
  return mix(layers, dur);
}

// `under_construction → intact`: hammer/wood clack sequence + ratchet/latch + settling dust + subtle warm finish tone.
function buildBuildComplete(rng) {
  const dur = 1.45;
  const layers = [];

  // 1. Hammer sequence.
  const hammerTimes = [0.0, 0.235, 0.455];
  const hammerPitch = [1.0, 1.045, 0.975];
  hammerTimes.forEach((t, i) => {
    const knock = woodKnock(228 * hammerPitch[i], rng, 0.05);
    const hit = norm(
      mix(
        [
          [knock, 0, 1],
          [click(2350 * hammerPitch[i], 0.003, 1.5, rng), 0, 0.55],
          [boom(130 * hammerPitch[i], 0.04, rng), 0, 0.5],
        ],
        0.45,
      ),
    );
    layers.push([hit, t, i === 0 ? 1.0 : 0.82 + 0.06 * (i % 2)]);
    layers.push([woodTick(360 * hammerPitch[i], rng, 0.012), t + 0.028, 0.12]);
  });

  // 2. Settling dust under the build sequence.
  const settleDur = dur - 0.35;
  const settle = dustSwell({ dur: settleDur, peakAt: 0.55, decay: 0.42, bright: 0.72, rng, flutterRate: 15, flutterDepth: 0.3 });
  layers.push([settle, 0.42, 0.11]);

  // 3. Ratchet teeth + tightening whir.
  const rTimes = [0.64, 0.687, 0.729, 0.768, 0.804, 0.837];
  rTimes.forEach((t, i) => layers.push([ratchetClick(1.0 + 0.04 * i, rng), t, 0.3 + 0.045 * i]));
  layers.push([scrape(0.24, 2600, 2.2, rng), 0.63, 0.07]);

  // 4. Latch clack.
  const latch = norm(
    mix(
      [
        [woodKnock(470, rng, 0.024), 0, 1],
        [click(2050, 0.0038, 1.8, rng), 0, 0.8],
        [boom(190, 0.028, rng), 0, 0.7],
      ],
      0.3,
    ),
  );
  layers.push([latch, 0.888, 0.82]);

  // 5. Subtle diegetic finish tone: damped open fifth (G3 + D4) with a faint metallic octave ping.
  const toneDur = 0.52;
  const finish = mix(
    [
      [tone(toneDur, 196, (t) => Math.min(1, t / 0.004) * Math.exp(-t / 0.19)), 0, 0.5],
      [tone(toneDur, 293.66, (t) => Math.min(1, t / 0.005) * Math.exp(-t / 0.15)), 0.006, 0.32],
      [tone(toneDur, 392.0, (t) => Math.min(1, t / 0.006) * Math.exp(-t / 0.1)), 0.003, 0.12],
      [tone(toneDur, 587.33, (t) => Math.min(1, t / 0.002) * Math.exp(-t / 0.085)), 0.004, 0.055],
    ],
    toneDur,
  );
  layers.push([finish, 0.905, 0.24]);

  // 6. One last settling tick.
  layers.push([stoneTick(1.1, rng, 0.9, 0.004), 1.12, 0.08]);
  return mix(layers, dur);
}

// Optional repair cue: ratchet tighten + small positive chime/thunk.
function buildRepair(rng) {
  const dur = 1.06;
  const layers = [];

  // 1. Accelerating ratchet teeth.
  const rTimes = [0.0, 0.08, 0.15, 0.212, 0.266, 0.312, 0.352, 0.386];
  rTimes.forEach((t, i) => layers.push([ratchetClick(0.92 + 0.035 * i, rng), t, 0.82 + 0.02 * i]));
  layers.push([scrape(0.44, 2300, 2.0, rng), 0.0, 0.085]);

  // 2. Rising tension creak (very low level).
  const creak = tone(0.42, (t) => 240 + 90 * t, (t) => Math.min(1, t / 0.01) * Math.exp(-t / 0.22));
  layers.push([norm(creak), 0.02, 0.1]);

  // 3. Final torque clack + thunk.
  const finalClack = norm(
    mix(
      [
        [click(1800, 0.004, 1.6, rng), 0, 0.9],
        [boom(150, 0.045, rng), 0, 1.0],
        [woodKnock(300, rng, 0.03), 0, 0.6],
      ],
      0.4,
    ),
  );
  layers.push([finalClack, 0.455, 1.0]);

  // 4. Small positive chime/thunk: warm metallic fifth (A4 + E5) over a soft thump.
  const chimeDur = 0.5;
  const chime = mix(
    [
      [tone(chimeDur, 440, (t) => Math.min(1, t / 0.003) * Math.exp(-t / 0.17)), 0, 0.55],
      [tone(chimeDur, 659.25, (t) => Math.min(1, t / 0.004) * Math.exp(-t / 0.14)), 0.008, 0.36],
      [tone(chimeDur, 1318.5, (t) => Math.min(1, t / 0.002) * Math.exp(-t / 0.07)), 0.004, 0.1],
      [boom(165, 0.05, rng), 0, 0.65],
    ],
    chimeDur,
  );
  layers.push([chime, 0.535, 0.36]);

  // 5. Faint settle dust.
  const settle = dustSwell({ dur: 0.42, peakAt: 0.08, decay: 0.13, bright: 0.9, rng, flutterRate: 20, flutterDepth: 0.25 });
  layers.push([settle, 0.47, 0.09]);
  return mix(layers, dur);
}

// ---------------------------------------------------------------------------
// Track table (metadata lives here; the manifest is emitted from it + measured QC)
// ---------------------------------------------------------------------------
const TRACKS = [
  {
    file: 'structure_collapse_burst_01.wav',
    group: 'burst',
    seed: 1101,
    peakDb: -1.5,
    fadeOut: 0.22,
    purpose: 'Primary dust-mask burst for the staged state swap (baseline): sharp low-mid thud + stone crack, broadband dust rush over 0.10-0.50 s, timber cracks, debris-ticks tail.',
    layer_recipe: 't=0 boom(72 Hz, 85 ms) + stoneCrack(26 ms) + woodCrack; t=0.065 secondary boom(62 Hz); crunch clusters at 0.035/0.12/0.21 s; 5 wood cracks (0.028-0.43 s); dust swell peak 0.16 s, tau 0.68 s (low-mid + 1.08 kHz rush + hiss, 20 Hz flutter, 2.1x soft saturation); low dust tail (tau 0.99 s); 14 sparse debris ticks from 0.42 s; late crumble + tick; smooth 0.22 s fade.',
    transition: { role: 'primary mask', offset_s: 0, gain_db: 0, pitch_variants_pct: 6, notes: 'Start on the swap frame; dust swell peaks at ~0.16 s so the swap at 0.10-0.20 s is buried under broadband noise.' },
    synth: {
      dur: 2.1, pitch: 1.0, thudFreq: 72, thudDecay: 0.085, dustPeakAt: 0.16, dustDecay: 0.68, bright: 1.0,
      woodTimes: [0.028, 0.095, 0.175, 0.29, 0.43], crunchTimes: [0.035, 0.12, 0.21], tickCount: 14, tickStart: 0.42,
      dustGain: 1.36, hitGain: 1.02,
    },
  },
  {
    file: 'structure_collapse_burst_02.wav',
    group: 'burst',
    seed: 1207,
    peakDb: -1.5,
    fadeOut: 0.25,
    purpose: 'Primary dust-mask burst (heavier, longer): lower sub thud, denser wooden roof-member fractures, longer dust tail.',
    layer_recipe: 't=0 boom(58 Hz, 90 ms) + stoneCrack + woodCrack; t=0.065 secondary boom(50 Hz); 3 crunch clusters; 7 wood cracks (0.022-0.52 s, lower pitch 0.93); dust swell peak 0.185 s, tau 0.80 s, darker brightness 0.86 (2.1x soft saturation); low dust tail (tau 1.16 s); 16 debris ticks from 0.44 s; late crumble + tick; 0.25 s fade.',
    transition: { role: 'primary mask (heavy variant)', offset_s: 0, gain_db: 0, pitch_variants_pct: 6, notes: 'Use for large/multi-tile collapses; longer mask coverage (~0.10-0.60 s).' },
    synth: {
      dur: 2.35, pitch: 0.93, thudFreq: 58, thudDecay: 0.09, dustPeakAt: 0.185, dustDecay: 0.8, bright: 0.86,
      woodTimes: [0.022, 0.06, 0.105, 0.155, 0.24, 0.36, 0.52], crunchTimes: [0.03, 0.11, 0.19], tickCount: 16, tickStart: 0.44,
      dustGain: 1.62, hitGain: 1.14,
    },
  },
  {
    file: 'structure_collapse_burst_03.wav',
    group: 'burst',
    seed: 1319,
    peakDb: -1.5,
    fadeOut: 0.2,
    purpose: 'Primary dust-mask burst (sharper/shorter): higher-pitched crack bias, faster dust peak, more pebble ticks.',
    layer_recipe: 't=0 boom(86 Hz, 78 ms) + stoneCrack(pitch 1.08) + woodCrack; t=0.06 secondary boom(74 Hz); 3 crunch clusters; 6 wood cracks (0.018-0.50 s); dust swell peak 0.135 s, tau 0.55 s, brighter 1.15 (2.1x soft saturation); low dust tail (tau 0.80 s); 18 debris ticks from 0.4 s; late crumble + tick; 0.20 s fade.',
    transition: { role: 'primary mask (short variant)', offset_s: 0, gain_db: 0, pitch_variants_pct: 6, notes: 'Use for small outbuildings / fast swaps; mask still strong at 0.10-0.20 s.' },
    synth: {
      dur: 1.92, pitch: 1.08, thudFreq: 86, thudDecay: 0.078, dustPeakAt: 0.135, dustDecay: 0.55, bright: 1.15,
      woodTimes: [0.018, 0.072, 0.13, 0.22, 0.33, 0.5], crunchTimes: [0.028, 0.1, 0.2], tickCount: 18, tickStart: 0.4,
      dustGain: 1.28, hitGain: 1.04,
    },
  },
  {
    file: 'structure_collapse_rumble_01.wav',
    group: 'rumble',
    seed: 2101,
    peakDb: -3.0,
    fadeOut: 0.38,
    highpass: 16,
    purpose: 'Low sub-rumble bed for camera-shake / collapse layering: 36->29 Hz blend with slow build (0.68 s) and decay.',
    layer_recipe: '3 detuned sub sines (36->29 Hz fundamental, 1.5x, 2.01x) on a build-to-0.68 s swell (tau 0.78 s); low-passed noise sub (<62 Hz); 70-210 Hz body noise with slow 0.8 Hz pulse; gated 160-700 Hz rubble grit; 10 sparse low crackle ticks; 16 Hz high-pass, 0.38 s fade.',
    transition: { role: 'collapse bed', offset_s: 0, gain_db: -8, pitch_variants_pct: 5, notes: 'Layer under the burst at low gain; raises camera-shake weight and sub pressure.' },
    synth: { dur: 2.8, subFreq: 36, subFreqEnd: 29, buildAt: 0.68, tau: 0.78, bright: 1.0, grit: 0.16 },
  },
  {
    file: 'structure_collapse_rumble_02.wav',
    group: 'rumble',
    seed: 2203,
    peakDb: -3.0,
    fadeOut: 0.42,
    highpass: 16,
    purpose: 'Low sub-rumble bed variant: deeper 32->26 Hz, later build (0.88 s), longer decay.',
    layer_recipe: '3 detuned sub sines (32->26 Hz fundamental, 1.5x, 2.01x) on a build-to-0.88 s swell (tau 0.9 s); low-passed noise sub; 70-200 Hz body noise; gated grit (lower brightness 0.9); 10 crackle ticks; 16 Hz high-pass, 0.42 s fade.',
    transition: { role: 'collapse bed (deep variant)', offset_s: 0, gain_db: -8, pitch_variants_pct: 5, notes: 'Pair with burst_02 or long collapses.' },
    synth: { dur: 2.95, subFreq: 32, subFreqEnd: 26, buildAt: 0.88, tau: 0.9, bright: 0.9, grit: 0.14 },
  },
  {
    file: 'structure_debris_01.wav',
    group: 'debris',
    seed: 3101,
    peakDb: -1.5,
    fadeOut: 0.16,
    purpose: 'Post-collapse rubble clatter: staggered stone/wood/plank hits, tumbling pebbles, light reverb tail.',
    layer_recipe: '14 staggered hits (stone_lg at t=0, wood, stone, stone_lg, plank, wood ... tapering to 1.24 s); pebble clusters at 0.155/0.60/0.93/1.16 s; low dusty bed (-26 dB); Schroeder reverb RT60 0.50 s wet 0.22; 0.16 s fade.',
    transition: { role: 'debris tail', offset_s: 0.12, gain_db: -4, pitch_variants_pct: 7, notes: 'Delay 0.10-0.15 s so clatter starts as the dust burst peaks; pitch-shift per instance to avoid repeats.' },
    synth: {
      dur: 1.55, pitch: 1.0, reverbRt: 0.5, reverbMix: 0.22,
      mainTimes: [
        { t: 0.0, kind: 'stone_lg', gain: 1.0, p: 1.0 }, { t: 0.052, kind: 'wood', gain: 0.62 },
        { t: 0.118, kind: 'stone', gain: 0.55 }, { t: 0.186, kind: 'stone_lg', gain: 0.72, p: 0.9 },
        { t: 0.263, kind: 'plank', gain: 0.55 }, { t: 0.342, kind: 'stone', gain: 0.42 },
        { t: 0.43, kind: 'wood', gain: 0.44 }, { t: 0.52, kind: 'stone_lg', gain: 0.4, p: 1.05 },
        { t: 0.63, kind: 'stone', gain: 0.3 }, { t: 0.74, kind: 'wood', gain: 0.26 },
        { t: 0.86, kind: 'plank', gain: 0.24 }, { t: 0.99, kind: 'stone', gain: 0.2 },
        { t: 1.11, kind: 'stone', gain: 0.14 }, { t: 1.24, kind: 'wood', gain: 0.12 },
      ],
      pebbleClusters: [0.155, 0.6, 0.93, 1.16],
    },
  },
  {
    file: 'structure_debris_02.wav',
    group: 'debris',
    seed: 3207,
    peakDb: -1.5,
    fadeOut: 0.16,
    purpose: 'Post-collapse rubble clatter variant: plank-first, lower pitch, tighter timing.',
    layer_recipe: '13 staggered hits (plank at t=0, stone_lg, stone, wood ... tapering to 1.08 s; pitch 0.94); pebble clusters at 0.12/0.54/0.89 s; low dusty bed (-26 dB); Schroeder reverb RT60 0.46 s wet 0.20; 0.16 s fade.',
    transition: { role: 'debris tail (variant)', offset_s: 0.12, gain_db: -4, pitch_variants_pct: 7, notes: 'Alternative to debris_01 when the same collapse repeats.' },
    synth: {
      dur: 1.34, pitch: 0.94, reverbRt: 0.46, reverbMix: 0.2,
      mainTimes: [
        { t: 0.0, kind: 'plank', gain: 1.0, p: 0.95 }, { t: 0.042, kind: 'stone_lg', gain: 0.85, p: 1.06 },
        { t: 0.098, kind: 'stone', gain: 0.5 }, { t: 0.158, kind: 'wood', gain: 0.55 },
        { t: 0.235, kind: 'stone', gain: 0.48 }, { t: 0.318, kind: 'stone_lg', gain: 0.5, p: 0.88 },
        { t: 0.41, kind: 'wood', gain: 0.38 }, { t: 0.5, kind: 'plank', gain: 0.3 },
        { t: 0.59, kind: 'stone', gain: 0.28 }, { t: 0.7, kind: 'stone', gain: 0.22 },
        { t: 0.83, kind: 'wood', gain: 0.17 }, { t: 0.96, kind: 'stone', gain: 0.13 },
        { t: 1.08, kind: 'stone', gain: 0.09 },
      ],
      pebbleClusters: [0.12, 0.54, 0.89],
    },
  },
  {
    file: 'structure_damage_01.wav',
    group: 'damage',
    seed: 4101,
    peakDb: -1.5,
    fadeOut: 0.12,
    purpose: '`intact → damaged` impact: wood splinter crack + stone crunch + solid thud + short dust puff.',
    layer_recipe: 't=0 boom(78 Hz, 75 ms) + woodCrack(28 ms) + stoneCrack(30 ms); splinter wood cracks at 0.016/0.042 s; crunch clusters at 0.004/0.03 s (4 grains); dust puff peak 0.035 s, tau 0.16 s; low rubble settle (tau 0.16 s); 3 debris ticks (0.13/0.22/0.34 s); 0.12 s fade.',
    transition: { role: 'damaged swap mask', offset_s: 0, gain_db: 0, pitch_variants_pct: 7, notes: 'Short mask for intact -> damaged; dust puff covers the first ~0.18 s with swap at ~0.03-0.08 s.' },
    synth: { dur: 0.68, thudFreq: 78, pitch: 1.0, dustDecay: 0.16, splinterTimes: [0, 0.016, 0.042], crunchTimes: [0.004, 0.03] },
  },
  {
    file: 'structure_damage_02.wav',
    group: 'damage',
    seed: 4203,
    peakDb: -1.5,
    fadeOut: 0.11,
    purpose: '`intact → damaged` impact variant: tighter, brighter, faster splinter burst.',
    layer_recipe: 't=0 boom(94 Hz, 70 ms) + woodCrack(pitch 1.1) + stoneCrack(1.19); 3 extra splinter cracks (0.009/0.024/0.05 s); 3 crunch clusters; dust puff peak 0.03 s, tau 0.12 s, bright 1.08; low rubble settle; 3 debris ticks; 0.11 s fade.',
    transition: { role: 'damaged swap mask (variant)', offset_s: 0, gain_db: 0, pitch_variants_pct: 7, notes: 'Alternate with damage_01 on repeated hits.' },
    synth: { dur: 0.6, thudFreq: 94, pitch: 1.1, dustDecay: 0.12, splinterTimes: [0, 0.009, 0.024, 0.05], crunchTimes: [0.006, 0.022, 0.05] },
  },
  {
    file: 'structure_build_complete.wav',
    group: 'build_complete',
    seed: 5101,
    peakDb: -1.5,
    fadeOut: 0.14,
    purpose: '`under_construction → intact`: hammer/wood clack sequence + ratchet/latch + settling dust + subtle diegetic finish tone.',
    layer_recipe: '3 hammer hits on timber at 0/0.235/0.455 s (woodKnock 228 Hz + click 2350 Hz + 130 Hz thump, rebound ticks at +28 ms); settling dust swell from 0.42 s (peak 0.97 s, tau 0.42 s, low gain); 6 ratchet teeth 0.64-0.837 s + tightening whir; latch clack at 0.888 s; damped G3+D4 open-fifth finish tone at 0.905 s (0.52 s, low gain); final settle tick 1.12 s; 0.14 s fade.',
    transition: { role: 'construction-complete cue', offset_s: 0, gain_db: -1, pitch_variants_pct: 4, notes: 'Start on the swap frame; last hammer lands at the reveal, latch seats at ~0.89 s.' },
    synth: { dur: 1.45 },
  },
  {
    file: 'structure_repair.wav',
    group: 'repair',
    seed: 5203,
    peakDb: -1.5,
    fadeOut: 0.12,
    purpose: 'Optional repair cue: accelerating ratchet tighten + final torque clack + small positive metallic chime/thunk + faint settle dust.',
    layer_recipe: '8 accelerating ratchet teeth 0-0.386 s with bp 2.3 kHz tightening whir + 240->330 Hz tension creak; final torque clack at 0.455 s; warm A4+E5 metallic fifth (chimeDur 0.5 s) over 165 Hz thump at 0.535 s; faint settle dust; 0.12 s fade.',
    transition: { role: 'repair cue', offset_s: 0, gain_db: -2, pitch_variants_pct: 4, notes: 'For damaged -> intact repair completions; keep negative-pitched variants within ±4 % so the chime stays in tune.' },
    synth: { dur: 1.06 },
  },
];

// ---------------------------------------------------------------------------
// Finalize + WAV I/O + validation
// ---------------------------------------------------------------------------
function finalize(x, { dur, peakDb = -1.5, fadeIn = 0.0004, fadeOut = 0.12, highpass = 18 }) {
  const n = Math.round(dur * SR);
  const y = new Float32Array(n);
  y.set(x.subarray(0, Math.min(x.length, n)));

  // Remove sub-sonic / DC content.
  const z = biquad(y, 'hp', highpass, 0.7071);
  let mean = 0;
  for (let i = 0; i < n; i++) mean += z[i];
  mean /= n;
  for (let i = 0; i < n; i++) z[i] -= mean;

  const a = Math.max(1, Math.round(fadeIn * SR));
  const b = Math.max(2, Math.round(fadeOut * SR));
  for (let i = 0; i < n; i++) {
    let g = 1;
    if (i < a) g *= i / a;
    const rem = n - 1 - i;
    if (rem < b) {
      const u = rem / b;
      g *= u * u * (3 - 2 * u);
    }
    z[i] *= g;
  }
  z[n - 1] = 0;

  // Peak-normalise to target dBFS (linear full scale = 1.0 == 32767).
  const pk = peak(z) || 1;
  const target = Math.pow(10, peakDb / 20);
  const g = target / pk;
  const out = new Float32Array(n);
  for (let i = 0; i < n; i++) out[i] = z[i] * g;
  return out;
}

const quantize = (v) => Math.max(-32767, Math.min(32767, Math.round(v * 32767)));

function writeWav16(file, samples) {
  const n = samples.length;
  const b = Buffer.alloc(44 + n * 2);
  b.write('RIFF', 0, 'ascii');
  b.writeUInt32LE(36 + n * 2, 4);
  b.write('WAVE', 8, 'ascii');
  b.write('fmt ', 12, 'ascii');
  b.writeUInt32LE(16, 16);
  b.writeUInt16LE(1, 20);
  b.writeUInt16LE(1, 22);
  b.writeUInt32LE(SR, 24);
  b.writeUInt32LE(SR * 2, 28);
  b.writeUInt16LE(2, 32);
  b.writeUInt16LE(16, 34);
  b.write('data', 36, 'ascii');
  b.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) b.writeInt16LE(quantize(samples[i]), 44 + i * 2);
  fs.writeFileSync(file, b);
}

function readWav16(file) {
  const b = fs.readFileSync(file);
  const errors = [];
  const ascii = (off, len) => b.toString('ascii', off, off + len);
  if (b.length < 44) return { errors: ['file shorter than 44-byte header'], buf: b };
  if (ascii(0, 4) !== 'RIFF') errors.push('missing RIFF');
  if (b.readUInt32LE(4) !== b.length - 8) errors.push(`RIFF size ${b.readUInt32LE(4)} != ${b.length - 8}`);
  if (ascii(8, 4) !== 'WAVE') errors.push('missing WAVE');
  if (ascii(12, 4) !== 'fmt ') errors.push('missing fmt chunk at 12');
  if (b.readUInt32LE(16) !== 16) errors.push(`fmt size ${b.readUInt32LE(16)} != 16`);
  if (b.readUInt16LE(20) !== 1) errors.push(`format ${b.readUInt16LE(20)} != PCM(1)`);
  if (b.readUInt16LE(22) !== 1) errors.push(`channels ${b.readUInt16LE(22)} != 1`);
  if (b.readUInt32LE(24) !== SR) errors.push(`sample rate ${b.readUInt32LE(24)} != ${SR}`);
  if (b.readUInt32LE(28) !== SR * 2) errors.push(`byte rate ${b.readUInt32LE(28)} != ${SR * 2}`);
  if (b.readUInt16LE(32) !== 2) errors.push(`block align ${b.readUInt16LE(32)} != 2`);
  if (b.readUInt16LE(34) !== 16) errors.push(`bits ${b.readUInt16LE(34)} != 16`);
  if (ascii(36, 4) !== 'data') errors.push('missing data chunk at 36');
  const dataBytes = b.readUInt32LE(40);
  if (dataBytes !== b.length - 44) errors.push(`data size ${dataBytes} != ${b.length - 44}`);
  if (dataBytes % 2 !== 0) errors.push('odd data size');
  const n = Math.floor(dataBytes / 2);
  const s = new Int16Array(n);
  for (let i = 0; i < n; i++) s[i] = b.readInt16LE(44 + i * 2);
  return { errors, samples: s, size: b.length };
}

const db = (v) => 20 * Math.log10(Math.max(v, 1e-12));

function validateTrack(track) {
  const file = path.join(OUT_DIR, track.file);
  const errors = [];
  if (!fs.existsSync(file)) return { file: track.file, errors: ['missing file'] };
  const w = readWav16(file);
  errors.push(...w.errors);
  const { samples: s, size } = w;
  const n = s.length;
  const durS = n / SR;
  const [minDur, maxDur] = BOUNDS[track.group];

  let maxAbs = 0, sum = 0, sumSq = 0, clipped = 0, peakIdx = 0, tailPeak = 0;
  for (let i = 0; i < n; i++) {
    const v = s[i];
    const a = Math.abs(v);
    if (a > maxAbs) { maxAbs = a; peakIdx = i; }
    if (a >= 32767) clipped++;
    sum += v;
    sumSq += v * v;
  }
  const last5 = Math.round(0.005 * SR);
  for (let i = Math.max(0, n - last5); i < n; i++) tailPeak = Math.max(tailPeak, Math.abs(s[i]));

  const peakLin = maxAbs / 32768;
  const peakDb = db(peakLin);
  const rmsLin = Math.sqrt(sumSq / n) / 32768;
  const rmsDb = db(rmsLin);
  const crestDb = peakDb - rmsDb;
  const dc = sum / n / 32768;
  const onsetLimit = maxAbs * 0.05;
  let onset = -1;
  for (let i = 0; i < n; i++) {
    if (Math.abs(s[i]) >= onsetLimit) { onset = i; break; }
  }
  const onsetMs = onset < 0 ? Infinity : (onset / SR) * 1000;
  const peakAtS = peakIdx / SR;

  // Window RMS helpers (swap-mask verification for bursts).
  const winRmsDb = (t0, t1) => {
    const a = Math.round(t0 * SR), b = Math.min(n, Math.round(t1 * SR));
    if (b <= a) return -120;
    let e = 0;
    for (let i = a; i < b; i++) e += s[i] * s[i];
    return db(Math.sqrt(e / (b - a)) / 32768);
  };

  if (durS < minDur || durS > maxDur) errors.push(`duration ${durS.toFixed(3)}s outside ${minDur}-${maxDur}s`);
  if (peakDb > -1.0) errors.push(`peak ${peakDb.toFixed(2)} dBFS > -1 dBFS`);
  if (Math.abs(peakDb - track.peakDb) > 0.3) errors.push(`peak ${peakDb.toFixed(2)} dBFS not at target ${track.peakDb}`);
  if (clipped > 0) errors.push(`${clipped} clipped samples`);
  if (Math.abs(dc) > 5e-4) errors.push(`DC ${dc.toExponential(2)} > 5e-4`);
  if (!(onsetMs <= 5)) errors.push(`onset ${onsetMs.toFixed(2)} ms > 5 ms`);
  if (Math.abs(s[n - 1]) > 1) errors.push(`last sample ${s[n - 1]} not near zero`);
  if (tailPeak / 32768 > 0.02) errors.push(`last 5 ms peak ${db(tailPeak / 32768).toFixed(1)} dBFS too hot`);
  if (rmsDb < -30 || rmsDb > -5) errors.push(`RMS ${rmsDb.toFixed(1)} dBFS out of -30..-5 range`);
  if (crestDb < 5 || crestDb > 28) errors.push(`crest ${crestDb.toFixed(1)} dB out of 5..28 range`);

  const stats = {
    file: track.file,
    duration_s: +durS.toFixed(3),
    peak_dbfs: +peakDb.toFixed(2),
    rms_dbfs: +rmsDb.toFixed(2),
    crest_db: +crestDb.toFixed(1),
    dc_dbfs: +db(Math.abs(dc)).toFixed(1),
    onset_ms: +onsetMs.toFixed(2),
    peak_at_s: +peakAtS.toFixed(3),
    tail_5ms_dbfs: +db(tailPeak / 32768).toFixed(1),
    size_bytes: size,
    errors,
  };

  if (track.group === 'burst') {
    stats.mask_rms_010_035_dbfs = +winRmsDb(0.1, 0.35).toFixed(2);
    stats.mask_rms_010_050_dbfs = +winRmsDb(0.1, 0.5).toFixed(2);
    if (peakAtS > 0.05) errors.push(`burst peak at ${peakAtS.toFixed(3)} s is not early (<= 0.05 s)`);
    if (stats.mask_rms_010_050_dbfs < -14) errors.push(`dust mask RMS ${stats.mask_rms_010_050_dbfs} dBFS < -14 dBFS`);
  }
  if (track.group === 'rumble') {
    const buildAt = track.synth.buildAt;
    if (peakAtS < buildAt * 0.55 || peakAtS > buildAt * 1.6) errors.push(`rumble peak at ${peakAtS.toFixed(3)} s outside build window for ${buildAt}`);
  }
  // Bursts, impacts, rubble and the build cue must peak in the first 80 ms; rumble builds slowly and repair builds to its final clack.
  if (['burst', 'debris', 'damage', 'build_complete'].includes(track.group) && peakAtS > 0.08) {
    errors.push(`peak at ${peakAtS.toFixed(3)} s is not within 80 ms`);
  }
  return stats;
}

function generateTrack(track) {
  const rng = makeRng(track.seed);
  let raw;
  if (track.group === 'burst') raw = buildBurst(track.synth, rng);
  else if (track.group === 'rumble') raw = buildRumble(track.synth, rng);
  else if (track.group === 'debris') raw = buildDebris(track.synth, rng);
  else if (track.group === 'damage') raw = buildDamage(track.synth, rng);
  else if (track.group === 'build_complete') raw = buildBuildComplete(rng);
  else if (track.group === 'repair') raw = buildRepair(rng);
  else throw new Error(`unknown group ${track.group}`);

  const finalized = finalize(raw, {
    dur: track.synth.dur,
    peakDb: track.peakDb,
    fadeOut: track.fadeOut,
    highpass: track.highpass ?? 18,
  });
  writeWav16(path.join(OUT_DIR, track.file), finalized);
}

function renderPreviews() {
  const ffmpeg = spawnSync('ffmpeg', ['-version'], { encoding: 'utf8' });
  if (ffmpeg.status !== 0) {
    console.warn('ffmpeg not found on PATH — skipping waveform previews');
    return false;
  }
  fs.mkdirSync(PREVIEW_DIR, { recursive: true });
  for (const t of TRACKS) {
    const wav = path.join(OUT_DIR, t.file);
    const png = path.join(PREVIEW_DIR, t.file.replace(/\.wav$/, '.png'));
    const r = spawnSync(
      'gdq',
      ['exec', 'cpu', '--', 'ffmpeg', '-y', '-v', 'error', '-i', wav, '-filter_complex', 'showwavespic=s=1200x240:colors=#d8d8d8', '-frames:v', '1', png],
      { encoding: 'utf8', env: { ...process.env, GDQ_PROJECT: 'aether-game', GDQ_CLASS: 'cpu' } },
    );
    if (r.status !== 0) throw new Error(`ffmpeg preview failed for ${t.file}: ${r.stderr}`);
  }
  return true;
}

function writeManifest(results) {
  const byFile = new Map(results.map((r) => [r.file, r]));
  const manifest = {
    schema: 1,
    generator: 'assets/tools/asset-pipeline/sfx/build_structure_sfx.mjs',
    regenerate: 'node assets/tools/asset-pipeline/sfx/build_structure_sfx.mjs',
    sample_rate: SR,
    channels: 1,
    bit_depth: 16,
    encoding: 'PCM (canonical 44-byte RIFF/WAVE header)',
    license: 'Original procedural synthesis (CC0 / project-owned). No external samples.',
    dsp_template: 'Deadweight/tools/assets/sfx.mjs (pure-JS RBJ biquad, envelopes, seeded noise helpers; rewritten, no external audio)',
    output_dir: 'aether/assets/packs/audio',
    duration_bounds_s: BOUNDS,
    transition_mix_guide: {
      swap_window_s: [0.1, 0.2],
      burst: { file: 'structure_collapse_burst_0[1-3].wav', offset_s: 0, gain_db: 0, pitch_randomise_pct: 6, note: 'One burst per swap, chosen at random; start at t=0 so the sharp crack lands on the first frame and the dust swell (peak 0.135-0.185 s) masks the 0.10-0.20 s swap.' },
      rumble: { file: 'structure_collapse_rumble_0[1-2].wav', offset_s: 0, gain_db: -8, pitch_randomise_pct: 5, note: 'Low bed; start together with the burst (slow build 0.68-0.88 s) for camera shake / collapse weight.' },
      debris: { file: 'structure_debris_0[1-2].wav', offset_s: 0.12, offset_range_s: [0.1, 0.15], gain_db: -4, pitch_randomise_pct: 7, note: 'Delayed 0.10-0.15 s so rubble clatter starts as the dust swells; layer on top of the burst tail.' },
      damage: { file: 'structure_damage_0[1-2].wav', offset_s: 0, gain_db: 0, pitch_randomise_pct: 7, note: 'Short intact -> damaged mask; dust puff peaks ~0.03-0.035 s.' },
      build_complete: { file: 'structure_build_complete.wav', offset_s: 0, gain_db: -1, pitch_randomise_pct: 4, note: 'under_construction -> intact cue; last hammer lands at the reveal, latch at ~0.89 s.' },
      repair: { file: 'structure_repair.wav', offset_s: 0, gain_db: -2, pitch_randomise_pct: 4, note: 'Optional damaged -> intact repair cue; keep pitch randomisation small so the fifth stays in tune.' },
      peak_targets_dbfs: { burst: -1.5, rumble: -3.0, debris: -1.5, damage: -1.5, build_complete: -1.5, repair: -1.5 },
    },
    tracks: TRACKS.map((t) => {
      const m = byFile.get(t.file) ?? {};
      return {
        file: t.file,
        path: `res://assets/packs/audio/${t.file}`,
        group: t.group,
        seed: t.seed,
        duration_s: m.duration_s,
        peak_dbfs: m.peak_dbfs,
        rms_dbfs: m.rms_dbfs,
        crest_db: m.crest_db,
        size_bytes: m.size_bytes,
        purpose: t.purpose,
        layer_recipe: t.layer_recipe,
        transition: {
          ...t.transition,
          peak_target_dbfs: t.peakDb,
          pitch_range_pct: t.transition.pitch_variants_pct,
        },
        ...(m.mask_rms_010_035_dbfs != null ? { mask_rms_010_035_dbfs: m.mask_rms_010_035_dbfs, mask_rms_010_050_dbfs: m.mask_rms_010_050_dbfs } : {}),
      };
    }),
  };
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n');
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
if (!VERIFY_ONLY) {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  for (const track of TRACKS) generateTrack(track);
}

const results = TRACKS.map(validateTrack);
const pad = (s, w) => String(s).padStart(w);
const padR = (s, w) => String(s).padEnd(w);

console.log(`${padR('file', 34)} ${pad('dur_s', 6)} ${pad('peak', 7)} ${pad('rms', 7)} ${pad('crest', 6)} ${pad('dc', 7)} ${pad('onset', 6)} ${pad('size', 8)}  result`);
for (const r of results) {
  if (r.errors?.some((e) => e === 'missing file')) {
    console.log(`${padR(r.file, 34)} MISSING`);
    continue;
  }
  console.log(
    `${padR(r.file, 34)} ${pad(r.duration_s.toFixed(3), 6)} ${pad(r.peak_dbfs.toFixed(2), 7)} ${pad(r.rms_dbfs.toFixed(2), 7)} ${pad(r.crest_db.toFixed(1), 6)} ${pad(r.dc_dbfs.toFixed(1), 7)} ${pad(r.onset_ms.toFixed(2), 6)} ${pad(r.size_bytes, 8)}  ${r.errors.length ? 'FAIL: ' + r.errors.join('; ') : 'PASS'}`,
  );
  if (r.mask_rms_010_035_dbfs != null) {
    console.log(`  └ dust-mask RMS 0.10-0.35 s ${r.mask_rms_010_035_dbfs.toFixed(2)} dBFS, 0.10-0.50 s ${r.mask_rms_010_050_dbfs.toFixed(2)} dBFS, peak at ${r.peak_at_s.toFixed(3)} s, tail 5 ms ${r.tail_5ms_dbfs.toFixed(1)} dBFS`);
  }
}

const failed = results.filter((r) => !r.errors || r.errors.length > 0);
if (!VERIFY_ONLY) {
  writeManifest(results);
  if (!NO_PREVIEWS) {
    const ok = renderPreviews();
    if (ok) console.log(`previews: ${TRACKS.length} PNGs -> ${path.relative(ROOT, PREVIEW_DIR)}`);
  }
  console.log(`manifest: ${path.relative(ROOT, MANIFEST_PATH)}`);
}
if (failed.length) {
  console.error(`\nSFX QC FAILED: ${failed.length}/${results.length} tracks`);
  process.exit(1);
}
console.log(`\nSFX QC PASS: ${results.length}/${results.length} tracks`);
