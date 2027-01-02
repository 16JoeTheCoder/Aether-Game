#!/usr/bin/env node
// Builds Petrel's SFX bank (petrel_*.wav): pulses, hatches, nova, ring drive, Unibeam. Pure synthesis in this file, no
// recordings and no ffmpeg. 16-bit 44.1 kHz mono, peak at -1.6 dBFS.
//
// Usage (from repo root): gdq exec cpu -- node assets/tools/asset-pipeline/sfx/build_petrel_sfx.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../../aether/assets/packs/audio');
const SR = 44100;
const TAU = Math.PI * 2;

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const soft = (x) => Math.tanh(x);
function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 2147483648 - 1; }; }

/** One layer: f(t, state) -> sample, summed into a buffer. */
function make(seconds, ...layers) {
  const out = new Float64Array(Math.round(seconds * SR));
  for (const layer of layers) for (let i = 0; i < out.length; i += 1) out[i] += layer(i / SR);
  return out;
}
/** Oscillator with a moving pitch. shape: 0 sine .. 1 saw-like. */
function osc(freq, amp, shape = 0) {
  let ph = Math.random() * 0;
  return (t) => { ph += freq(t) / SR; const s = Math.sin(TAU * ph); const saw = 2 * (ph - Math.floor(ph + 0.5)); return amp(t) * (s * (1 - shape) + saw * shape); };
}
/** Noise through a resonant state-variable filter. kind: 'low' | 'band' | 'high'. */
function hiss(seed, kind, freq, q, amp) {
  const r = rng(seed); let low = 0; let band = 0;
  return (t) => {
    const f = 2 * Math.sin(Math.PI * Math.min(0.22, freq(t) / SR));
    let y = 0;
    for (let k = 0; k < 2; k += 1) { low += f * band; const high = r() - low - band / q; band += f * high; y = kind === 'low' ? low : kind === 'band' ? band : high; }
    return y * amp(t);
  };
}
const hit = (attack, decay, start = 0) => (t) => (t < start ? 0 : clamp((t - start) / attack) * Math.exp(-Math.max(0, t - start - attack) * decay));
const fall = (f0, f1, k) => (t) => f1 + (f0 - f1) * Math.exp(-k * t);
const rise = (f0, f1, s, p = 2) => (t) => f0 + (f1 - f0) * clamp(t / s) ** p;
const mul = (g, a) => (t) => g * a(t);

function write(name, buf, drive = 1.4) {
  const n = buf.length; let peak = 0;
  for (let i = 0; i < n; i += 1) { buf[i] = soft(buf[i] * drive); const edge = Math.min(1, i / 40, (n - i) / 900); buf[i] *= edge; peak = Math.max(peak, Math.abs(buf[i])); }
  const gain = 10 ** (-1.6 / 20) / peak;
  const wav = Buffer.alloc(44 + n * 2);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + n * 2, 4); wav.write('WAVEfmt ', 8); wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(1, 22);
  wav.writeUInt32LE(SR, 24); wav.writeUInt32LE(SR * 2, 28); wav.writeUInt16LE(2, 32); wav.writeUInt16LE(16, 34); wav.write('data', 36); wav.writeUInt32LE(n * 2, 40);
  let energy = 0;
  for (let i = 0; i < n; i += 1) { const v = buf[i] * gain; energy += v * v; wav.writeInt16LE(Math.round(v * 32767), 44 + i * 2); }
  fs.writeFileSync(path.join(OUT, `petrel_${name}.wav`), wav);
  console.log(`petrel_${name}.wav ${(n / SR).toFixed(2)} s, peak ${(20 * Math.log10(peak * gain)).toFixed(2)} dB, rms ${(10 * Math.log10(energy / n)).toFixed(1)} dB`);
}

// Palm pulse: a click, a falling zap with body, a short air tail.
for (const [i, f] of [1, 1.07, 0.94].entries()) {
  write(`pulse_0${i + 1}`, make(0.32,
    hiss(11 + i, 'high', () => 5200, 0.9, mul(0.5, hit(0.0006, 240))),
    osc(fall(2300 * f, 190, 34), mul(0.75, hit(0.001, 17)), 0.35),
    osc(fall(1150 * f, 95, 26), mul(0.6, hit(0.001, 13)), 0.1),
    osc(fall(170, 48, 22), mul(0.95, hit(0.002, 15))),
    hiss(31 + i, 'band', fall(4200, 700, 16), 1.6, mul(0.55, hit(0.002, 15)))), 1.7);
}
write('dry', make(0.16, osc(fall(420, 180, 18), mul(0.6, hit(0.001, 30)), 0.5), hiss(5, 'band', () => 2400, 3, mul(0.3, hit(0.001, 60)))));
write('hatch', make(0.30,
  hiss(41, 'band', () => 3100, 5, (t) => 0.8 * hit(0.0008, 120)(t) + 0.9 * hit(0.0008, 90, 0.085)(t)),
  osc(rise(150, 420, 0.1, 1), (t) => 0.35 * hit(0.01, 22)(t), 0.6),
  osc(fall(190, 90, 30), (t) => 0.6 * hit(0.001, 45, 0.085)(t))));
for (const i of [0, 1]) {
  write(`pop_0${i + 1}`, make(0.34,
    osc(fall(260 + 40 * i, 62, 28), mul(0.9, hit(0.001, 20))),
    hiss(51 + i, 'band', fall(1500, 420, 14), 1.1, mul(1.0, hit(0.002, 16))),
    hiss(61 + i, 'high', () => 4000, 0.8, mul(0.2, hit(0.001, 70)))));
}
// Nova: air and pitch are sucked in, a gap of a hair, then the floor drops.
write('nova_charge', make(0.34,
  osc(rise(120, 980, 0.3), (t) => 0.5 * clamp(t / 0.28) ** 1.5, 0.3),
  osc(rise(182, 1480, 0.3), (t) => 0.3 * clamp(t / 0.28) ** 2, 0.2),
  hiss(71, 'band', rise(500, 6200, 0.3), 2.2, (t) => 0.8 * clamp(t / 0.3) ** 2)));
write('nova_boom', make(1.5,
  osc(fall(150, 34, 7), mul(1.3, hit(0.002, 3.2))),
  osc(fall(900, 60, 20), mul(0.6, hit(0.001, 12)), 0.4),
  hiss(81, 'low', fall(5200, 260, 5), 0.8, mul(1.1, hit(0.002, 4.5))),
  hiss(82, 'band', fall(2600, 500, 2.4), 1.4, mul(0.35, hit(0.03, 3.4)))), 2.0);
// Ring drive: servo halves clap shut, the burner lights, and the end.
write('ram_arm', make(0.42,
  osc(rise(90, 520, 0.2, 1.4), (t) => 0.5 * clamp(t / 0.05) * (t < 0.2 ? 1 : Math.exp(-(t - 0.2) * 40)), 0.7),
  hiss(91, 'band', () => 2600, 4, (t) => 1.0 * hit(0.001, 70, 0.19)(t)),
  osc(fall(240, 70, 26), (t) => 1.0 * hit(0.001, 26, 0.19)(t)),
  hiss(92, 'band', rise(400, 3800, 0.4), 1.5, (t) => 0.5 * clamp((t - 0.15) / 0.25) ** 2)));
write('ram_go', make(1.6,
  osc(fall(130, 46, 5), (t) => 1.1 * hit(0.003, 2.0)(t)),
  osc((t) => 78 + 14 * clamp(t / 1.2), (t) => 0.35 * clamp(t / 0.05) * Math.exp(-t * 1.3), 0.8),
  hiss(101, 'low', fall(6500, 900, 2.2), 0.9, (t) => 1.1 * hit(0.004, 1.9)(t)),
  hiss(102, 'band', rise(900, 2600, 1.2, 1), 1.6, (t) => 0.5 * clamp(t / 0.1) * Math.exp(-t * 1.8))), 1.9);
write('ram_boom', make(1.9,
  hiss(111, 'high', () => 3000, 0.9, mul(0.7, hit(0.0006, 60))),
  osc(fall(190, 29, 6), mul(1.5, hit(0.002, 2.4))),
  hiss(112, 'low', fall(7000, 170, 4), 0.8, mul(1.5, hit(0.002, 3.0))),
  hiss(113, 'band', fall(1400, 240, 1.6), 1.2, mul(0.6, hit(0.05, 2.2)))), 2.4);
// Unibeam: a turbine that climbs, then a wall of sound that holds for as long as the beam (3.4 s), then it winds down.
write('unibeam_charge', make(0.66,
  osc(rise(70, 620, 0.64, 1.7), (t) => 0.55 * clamp(t / 0.5), 0.55),
  osc(rise(141, 1247, 0.64, 1.7), (t) => 0.35 * clamp(t / 0.55) ** 1.5, 0.3),
  osc(rise(420, 3600, 0.64, 2.2), (t) => 0.22 * clamp(t / 0.6) ** 2),
  hiss(121, 'band', rise(300, 7000, 0.64, 2), 1.8, (t) => 0.7 * clamp(t / 0.62) ** 2.4)));
{
  const hold = (t) => Math.min(1, t / 0.01) * clamp((3.55 - t) / 0.35);
  const throb = (t) => 0.8 + 0.2 * Math.sin(TAU * 11 * t);
  write('unibeam_fire', make(3.6,
    osc(fall(170, 41, 9), (t) => 1.4 * hit(0.002, 2.2)(t)),
    osc(() => 55, (t) => 0.55 * hold(t) * throb(t), 0.35),
    osc(() => 82.6, (t) => 0.38 * hold(t), 0.75),
    osc(() => 110.7, (t) => 0.28 * hold(t) * throb(t + 0.03), 0.8),
    osc((t) => 1320 + 24 * Math.sin(TAU * 7 * t), (t) => 0.10 * hold(t)),
    hiss(131, 'band', (t) => 2300 + 500 * Math.sin(TAU * 3.1 * t), 1.2, (t) => 0.42 * hold(t)),
    hiss(132, 'low', fall(6000, 620, 4), 0.9, (t) => 0.7 * hold(t) * (0.5 + 0.9 * Math.exp(-t * 3)))), 1.6);
}
write('unibeam_end', make(0.95,
  osc(fall(520, 42, 5), (t) => 0.7 * hit(0.004, 3.4)(t), 0.5),
  osc(fall(1900, 130, 6), (t) => 0.25 * hit(0.004, 4.5)(t)),
  hiss(141, 'band', fall(4200, 320, 4), 1.3, (t) => 0.7 * hit(0.01, 3.6)(t))));
// Hit confirmation: a crisp high tick over a small thump, short enough to repeat on a fast pulse combo.
write('hit', make(0.14,
  osc(fall(3400, 2600, 30), mul(0.55, hit(0.0005, 55)), 0.2),
  osc(fall(1250, 720, 28), mul(0.7, hit(0.0005, 34))),
  hiss(151, 'high', () => 6200, 1.4, mul(0.35, hit(0.0004, 80))),
  osc(fall(240, 120, 22), mul(0.5, hit(0.001, 30)))), 1.3);
// Tinnitus after a hard crash: a thin high ring that slowly fades and wavers, with a little air.
write('ringing', make(2.8,
  osc((t) => 3150 + 55 * Math.sin(TAU * 0.35 * t), (t) => 0.42 * Math.exp(-t * 1.35) * clamp(t / 0.03) * (0.72 + 0.28 * Math.sin(TAU * 0.8 * t))),
  osc((t) => 4680 + 80 * Math.sin(TAU * 0.27 * t + 1.0), (t) => 0.20 * Math.exp(-t * 1.7) * clamp(t / 0.04) * (0.7 + 0.3 * Math.sin(TAU * 0.6 * t + 0.4))),
  hiss(161, 'band', () => 3900, 3.2, (t) => 0.24 * Math.exp(-t * 2.2) * clamp(t / 0.05))), 0.7);
// Arc Refocuser: the back blades fan out on a servo whir with three locking clunks; retracting is the same snap reversed
// and shorter; the overcharged pulse is tighter, brighter and heavier than the palm pulse but under 0.2 s so 7/s is not harsh.
write('refocuser_deploy', make(0.35,
  osc(rise(150, 780, 0.26, 1.5), (t) => 0.5 * clamp(t / 0.015) * (t < 0.28 ? 1 : Math.exp(-(t - 0.28) * 45)), 0.65),
  osc(rise(300, 1560, 0.26, 1.5), (t) => 0.28 * clamp(t / 0.02) * (t < 0.28 ? 1 : Math.exp(-(t - 0.28) * 50)), 0.35),
  hiss(171, 'band', () => 3200, 4.5, (t) => 0.55 * (hit(0.0008, 110, 0.05)(t) + hit(0.0008, 95, 0.15)(t) + hit(0.0008, 80, 0.27)(t))),
  osc(fall(230, 78, 30), (t) => 0.85 * (hit(0.001, 36, 0.05)(t) + 0.9 * hit(0.001, 34, 0.15)(t) + 1.0 * hit(0.001, 30, 0.27)(t))),
  hiss(172, 'high', () => 6200, 0.9, mul(0.25, hit(0.0006, 90)))), 1.15);
write('refocuser_retract', make(0.2,
  osc(fall(760, 170, 17), (t) => 0.55 * hit(0.008, 20)(t), 0.65),
  osc(fall(1520, 320, 17), (t) => 0.25 * hit(0.008, 26)(t), 0.35),
  hiss(181, 'band', fall(3400, 1600, 9), 4.5, (t) => 0.8 * (hit(0.0008, 140, 0.015)(t) + hit(0.0008, 100, 0.12)(t))),
  osc(fall(250, 90, 34), (t) => 0.9 * (0.7 * hit(0.001, 42, 0.015)(t) + hit(0.001, 32, 0.12)(t))),
  hiss(182, 'high', () => 6400, 0.9, mul(0.22, hit(0.0006, 120)))), 1.75);
write('refocuser_pulse', make(0.2,
  hiss(191, 'high', () => 7600, 0.9, mul(0.42, hit(0.0005, 300))),
  osc(fall(3200, 260, 40), mul(0.7, hit(0.0008, 26)), 0.32),
  osc(fall(1600, 140, 30), mul(0.55, hit(0.0008, 21)), 0.12),
  osc(fall(210, 42, 24), mul(1.1, hit(0.002, 20))),
  hiss(192, 'band', fall(5200, 850, 22), 1.5, mul(0.5, hit(0.002, 21)))), 1.7);
console.log('hit + ringing + refocuser written');
