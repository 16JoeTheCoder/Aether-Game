#!/usr/bin/env node
// Builds the Skein silk-line / weave / limb SFX bank (skein_*.wav) for Iron Aether Swarm.
//
// Every sound is produced by ffmpeg (lavfi synthesis + filters) only: no pack WAV and no third-party
// recording is read as an input. All ffmpeg runs go through the machine-wide gdq queue:
//   gdq exec cpu -- ffmpeg ...
// Output: 16-bit 44.1 kHz mono PCM WAV, peak placed at -1.6 dBFS (<= -1.5 dBFS), trimmed to the sample-accurate onset
// (first sample above -40 dB relative to peak), 1.2 ms cubic fade-in and short fade-out; the two loops
// (skein_glide_loop.wav, skein_weave_hum.wav) are built seamlessly by wrap-crossfading the noise
// layers and using period-exact partials.
//
// Requirements: ffmpeg + gdq on PATH, Godot's audio pack in aether/assets/packs/audio.
// Usage (from repo root):
//   node assets/tools/asset-pipeline/sfx/build_skein_sfx.mjs              # build + measure
//   node assets/tools/asset-pipeline/sfx/build_skein_sfx.mjs --previews  # also write waveform/spectrum PNGs
//   node assets/tools/asset-pipeline/sfx/build_skein_sfx.mjs --verify    # measure existing files only
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const PACK = path.join(ROOT, 'aether/assets/packs/audio');
const REVIEW = path.join(ROOT, 'build/review/skein/audio');
const WIP = path.join(ROOT, 'build/review/skein/wip/audio');
const SR = 44100;
const PEAK_TARGET_DB = -1.6;
const PEAK_MAX_DB = -1.5;
const ONSET_REL_DB = -40;
const FLAGS = new Set(process.argv.slice(2));
const PREVIEWS = FLAGS.has('--previews');
const VERIFY_ONLY = FLAGS.has('--verify');

const ENV = { ...process.env, GDQ_PROJECT: 'aether-game', GDQ_CLASS: 'cpu', GDQ_TEAM: 'skein', GDQ_ROLE: 'worker' };

function run(cmd, args) {
  return new Promise((resolve) => {
    const child = spawn(cmd, args, { env: ENV });
    const out = [];
    const err = [];
    child.stdout.on('data', (d) => out.push(d));
    child.stderr.on('data', (d) => err.push(d));
    child.on('close', (code) => resolve({ code, stdout: Buffer.concat(out).toString('utf8'), stderr: Buffer.concat(err).toString('utf8') }));
  });
}

/** Runs ffmpeg through gdq. `args` is the ffmpeg argument list. */
async function ffmpeg(args, label, logLevel = 'error') {
  const res = await run('gdq', ['exec', 'cpu', '--', 'ffmpeg', '-hide_banner', '-v', logLevel, '-y', ...args]);
  if (res.code !== 0) throw new Error(`ffmpeg failed [${label}]: ${res.stderr || res.stdout}`);
  return res;
}

/** Bounded parallel map so the queue is fed without spawning hundreds of gdq clients at once. */
async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, () => worker()));
  return out;
}

const lavfi = (expr, dur) => ['-f', 'lavfi', '-t', String(dur), '-i', expr];
const noise = (color, seed, dur, amp = 0.8) => lavfi(`anoisesrc=color=${color}:seed=${seed}:amplitude=${amp}:sample_rate=${SR}:duration=${dur}`, dur);
const evalSrc = (expr, dur) => lavfi(`aevalsrc=exprs='${expr}':s=${SR}:d=${dur}`, dur);
// Inharmonic decaying partials, each a slightly detuned pair so metal rings/clangs instead of sounding like a pure bell.
function partials(base, ratios, decays, amps, beat = 0.004) {
  return ratios.map((r, i) => {
    const f = (base * r).toFixed(2);
    const g = (base * r * (1 + beat)).toFixed(2);
    return `${amps[i]}*(sin(2*PI*${f}*t)+0.7*sin(2*PI*${g}*t+0.8))*exp(-${decays[i]}*t)`;
  }).join('+');
}
// Sub-sweep expressions: f(t) = f0 + df * exp(-k t), integrated phase.
const sweep = (f0, df, k) => `sin(2*PI*(${f0}*t+${(df / k).toFixed(4)}*(1-exp(-${k}*t))))`;
const MONO = 'aformat=channel_layouts=mono';

// Wrap-crossfaded seamless noise layer: noise of D+xf seconds, first xf seconds crossfaded with the
// D..D+xf tail, then the 1..D body concatenated, so the loop joins continuously at t=0 / t=D.
function wrapLayer(idx, label, preChain, postVolume, D, xf, gain) {
  const n = D + xf;
  return `[${idx}:a]${MONO},${preChain},atrim=start=0:end=${n},asetpts=PTS-STARTPTS,asplit=3[${label}a][${label}b][${label}c];` +
    `[${label}a]atrim=start=0:end=${xf},asetpts=PTS-STARTPTS,afade=t=in:st=0:d=${xf}:curve=qsin[${label}h];` +
    `[${label}b]atrim=start=${D}:end=${n},asetpts=PTS-STARTPTS,afade=t=out:st=0:d=${xf}:curve=hsin[${label}w];` +
    `[${label}c]atrim=start=${xf}:end=${D},asetpts=PTS-STARTPTS[${label}m];` +
    `[${label}h][${label}w]amix=inputs=2:normalize=0:duration=first[${label}hw];` +
    `[${label}hw][${label}m]concat=n=2:v=0:a=1,atrim=start=0:end=${D},asetpts=PTS-STARTPTS,volume=volume='${postVolume}':eval=frame,volume=${gain}[${label}];`;
}

// ---------------------------------------------------------------------------
// Sound designs. Each id writes a finalized WAV into the design staging folder; the wired bank and the
// review candidates are copies of those files, so a wired file is byte-identical to its candidate.
// ---------------------------------------------------------------------------
const DESIGNS = {
  // --- Loom Line fire: dry silk thwip, short (A/B/C review candidates) -------------
  line_fire_A: {
    dur: 0.17, fadeOut: 0.025,
    args: (raw) => [
      ...noise('white', 1101, 0.35), ...noise('white', 1102, 0.35),
      ...evalSrc('(sin(2*PI*(520*t-900*t*t))+0.4*sin(2*PI*(1040*t-1800*t*t)))*exp(-38*t)', 0.35),
      ...noise('pink', 1103, 0.35),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=900,equalizer=f=2400:t=q:w=1.2:g=3,lowpass=f=6000,volume=volume='exp(-42*t)':eval=frame,volume=0.9[snap];` +
        `[1:a]${MONO},bandpass=f=1300:width_type=o:w=1.2,volume=volume='exp(-32*t)':eval=frame,volume=1.8[cloth];` +
        `[2:a]${MONO},lowpass=f=4000,volume=0.55[chirp];` +
        `[3:a]${MONO},highpass=f=180,lowpass=f=1400,volume=volume='exp(-28*t)':eval=frame,volume=0.9[body];` +
        `[snap][cloth][chirp][body]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.32,lowpass=f=6500,acompressor=threshold=-12dB:ratio=2:attack=1:release=60:makeup=1.5[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  line_fire_B: {
    dur: 0.13, fadeOut: 0.020,
    args: (raw) => [
      ...noise('white', 1111, 0.28), ...noise('white', 1112, 0.28),
      ...evalSrc('(sin(2*PI*(880*t-1900*t*t))+0.4*sin(2*PI*(1760*t-3800*t*t)))*exp(-50*t)', 0.28),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=1500,equalizer=f=4200:t=q:w=1.2:g=3,lowpass=f=7500,volume=volume='exp(-55*t)':eval=frame,volume=1.0[snap];` +
        `[1:a]${MONO},bandpass=f=2100:width_type=o:w=1.0,volume=volume='exp(-42*t)':eval=frame,volume=1.6[cloth];` +
        `[2:a]${MONO},lowpass=f=5500,volume=0.45[chirp];` +
        `[snap][cloth][chirp]amix=inputs=3:normalize=0:duration=longest,atrim=0:0.25,lowpass=f=7500,acompressor=threshold=-12dB:ratio=2:attack=1:release=55:makeup=1.5[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  line_fire_C: {
    dur: 0.22, fadeOut: 0.040,
    args: (raw) => [
      ...noise('white', 1121, 0.40), ...noise('white', 1122, 0.40), ...noise('pink', 1123, 0.40),
      ...evalSrc('(sin(2*PI*(360*t-520*t*t))+0.35*sin(2*PI*(720*t-1040*t*t)))*exp(-26*t)', 0.40),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=650,lowpass=f=4500,volume=volume='exp(-34*t)':eval=frame,volume=0.8[snap];` +
        `[1:a]${MONO},bandpass=f=820:width_type=o:w=1.4,volume=volume='exp(-26*t)':eval=frame,volume=2.0[cloth];` +
        `[2:a]${MONO},highpass=f=120,lowpass=f=900,volume=volume='exp(-20*t)':eval=frame,volume=1.3[body];` +
        `[3:a]${MONO},lowpass=f=2500,volume=0.5[chirp];` +
        `[snap][cloth][body][chirp]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.36,lowpass=f=5000,acompressor=threshold=-12dB:ratio=2:attack=1:release=70:makeup=1.5[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Line hit: soft splat / thunk ------------------------------------------------
  line_hit_1: {
    dur: 0.30, fadeOut: 0.07,
    args: (raw) => [
      ...evalSrc(`${sweep(115, 70, 22)}*exp(-26*t)`, 0.4),
      ...noise('pink', 1201, 0.4), ...noise('white', 1202, 0.4), ...noise('brown', 1203, 0.4),
      '-filter_complex',
        `[0:a]${MONO},volume=0.9[thump];` +
        `[1:a]${MONO},bandpass=f=550:width_type=o:w=1.4,volume=volume='exp(-24*t)':eval=frame,volume=3.0[wet];` +
        `[2:a]${MONO},highpass=f=2000,lowpass=f=7000,volume=volume='exp(-50*t)':eval=frame,volume=0.8[spray];` +
        `[3:a]${MONO},lowpass=f=350,volume=volume='exp(-16*t)':eval=frame,volume=1.4[body];` +
        `[thump][wet][spray][body]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.4,acompressor=threshold=-14dB:ratio=2.5:attack=1:release=90:makeup=2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  line_hit_2: {
    dur: 0.35, fadeOut: 0.09,
    args: (raw) => [
      ...evalSrc(`${sweep(92, 58, 20)}*exp(-22*t)`, 0.45),
      ...noise('pink', 1211, 0.45), ...noise('white', 1212, 0.45), ...noise('brown', 1213, 0.45),
      '-filter_complex',
        `[0:a]${MONO},volume=1.0[thump];` +
        `[1:a]${MONO},bandpass=f=420:width_type=o:w=1.5,volume=volume='exp(-20*t)':eval=frame,volume=3.2[wet];` +
        `[2:a]${MONO},highpass=f=1500,lowpass=f=6500,volume=volume='exp(-45*t)':eval=frame,volume=0.7[spray];` +
        `[3:a]${MONO},lowpass=f=300,volume=volume='exp(-13*t)':eval=frame,volume=1.8[body];` +
        `[thump][wet][spray][body]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.45,acompressor=threshold=-14dB:ratio=2.5:attack=1:release=100:makeup=2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Line taut: creak of a loaded cord -------------------------------------------
  line_taut_1: {
    dur: 0.42, fadeOut: 0.09,
    args: (raw) => [
      ...noise('pink', 1301, 0.75),
      ...evalSrc('(sin(2*PI*(168*t+120*t*t))+0.32*sin(2*PI*(336*t+240*t*t)))*exp(-3*t)*(0.62+0.38*sin(2*PI*31*t))', 0.75),
      ...noise('white', 1302, 0.75),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=350,lowpass=f=2200,volume=volume='min(1,t/0.03)*exp(-1.2*t)*(0.22+0.78*pow(abs(sin(2*PI*(26*t+18*t*t))),6))':eval=frame,volume=3.0[creak];` +
        `[1:a]${MONO},highpass=f=100,volume=0.32[tone];` +
        `[2:a]${MONO},bandpass=f=1800:width_type=o:w=0.9,volume=volume='exp(-4*t)*pow(abs(sin(2*PI*(45*t+10*t*t))),4)':eval=frame,volume=1.6[fric];` +
        `[creak][tone][fric]amix=inputs=3:normalize=0:duration=longest,atrim=0:0.75,lowpass=f=5500,acompressor=threshold=-14dB:ratio=2:attack=2:release=100:makeup=1.5[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  line_taut_2: {
    dur: 0.48, fadeOut: 0.10,
    args: (raw) => [
      ...noise('pink', 1311, 0.85),
      ...evalSrc('(sin(2*PI*(122*t+90*t*t))+0.35*sin(2*PI*(244*t+180*t*t)))*exp(-2.6*t)*(0.6+0.4*sin(2*PI*23*t))', 0.85),
      ...noise('white', 1312, 0.85),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=280,lowpass=f=1600,volume=volume='min(1,t/0.04)*exp(-1.0*t)*(0.2+0.8*pow(abs(sin(2*PI*(19*t+14*t*t))),6))':eval=frame,volume=3.2[creak];` +
        `[1:a]${MONO},highpass=f=80,volume=0.38[tone];` +
        `[2:a]${MONO},bandpass=f=1300:width_type=o:w=0.9,volume=volume='exp(-3.5*t)*pow(abs(sin(2*PI*(38*t+8*t*t))),4)':eval=frame,volume=1.8[fric];` +
        `[creak][tone][fric]amix=inputs=3:normalize=0:duration=longest,atrim=0:0.85,lowpass=f=4200,acompressor=threshold=-14dB:ratio=2:attack=2:release=110:makeup=1.5[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Line release: whip-back free ------------------------------------------------
  line_release_1: {
    dur: 0.33, fadeOut: 0.08,
    args: (raw) => [
      ...evalSrc('(sin(2*PI*(210*t-140*t*t))+0.5*sin(2*PI*(420*t-280*t*t)))*exp(-16*t)*(0.7+0.3*sin(2*PI*57*t))', 0.55),
      ...noise('white', 1401, 0.55),
      ...evalSrc(`${sweep(90, 50, 28)}*exp(-30*t)`, 0.55),
      ...noise('pink', 1402, 0.55),
      '-filter_complex',
        `[0:a]${MONO},lowpass=f=3500,volume=0.5[twang];` +
        `[1:a]${MONO},bandpass=f=1600:width_type=o:w=1.1,volume=volume='exp(-30*t)':eval=frame,volume=1.8[whip];` +
        `[2:a]${MONO},volume=0.6[sub];` +
        `[3:a]${MONO},highpass=f=600,lowpass=f=3000,volume=volume='exp(-10*t)':eval=frame,volume=0.5[tail];` +
        `[twang][whip][sub][tail]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.55,acompressor=threshold=-14dB:ratio=2:attack=1:release=70:makeup=1.6[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  line_release_2: {
    dur: 0.27, fadeOut: 0.06,
    args: (raw) => [
      ...evalSrc('(sin(2*PI*(285*t-190*t*t))+0.45*sin(2*PI*(570*t-380*t*t)))*exp(-20*t)*(0.72+0.28*sin(2*PI*63*t))', 0.45),
      ...noise('white', 1411, 0.45),
      ...evalSrc(`${sweep(105, 55, 32)}*exp(-34*t)`, 0.45),
      ...noise('white', 1412, 0.45),
      '-filter_complex',
        `[0:a]${MONO},lowpass=f=4200,volume=0.45[twang];` +
        `[1:a]${MONO},bandpass=f=2400:width_type=o:w=1.0,volume=volume='exp(-36*t)':eval=frame,volume=2.0[whip];` +
        `[2:a]${MONO},volume=0.5[sub];` +
        `[3:a]${MONO},highpass=f=1200,lowpass=f=5000,volume=volume='exp(-12*t)':eval=frame,volume=0.4[tail];` +
        `[twang][whip][sub][tail]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.45,acompressor=threshold=-14dB:ratio=2:attack=1:release=60:makeup=1.6[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Web-Skip: fire plus air -----------------------------------------------------
  skip_1: {
    dur: 0.58, fadeOut: 0.15,
    args: (raw) => [
      ...noise('white', 1501, 0.9), ...noise('white', 1502, 0.9),
      ...evalSrc('(sin(2*PI*(620*t-1000*t*t))+0.35*sin(2*PI*(1240*t-2000*t*t)))*exp(-34*t)', 0.9),
      ...noise('pink', 1503, 0.9), ...noise('white', 1504, 0.9), ...noise('brown', 1505, 0.9),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=1100,equalizer=f=2600:t=q:w=1.2:g=3,lowpass=f=6500,volume=volume='exp(-42*t)':eval=frame,volume=0.9[fire_snap];` +
        `[1:a]${MONO},bandpass=f=1400:width_type=o:w=1.2,volume=volume='exp(-32*t)':eval=frame,volume=1.6[fire_cloth];` +
        `[2:a]${MONO},lowpass=f=4200,volume=0.5[chirp];` +
        `[3:a]${MONO},highpass=f=250,lowpass=f=2400,volume=volume='if(lt(t,0.22),pow(t/0.22,2.0),exp(-(t-0.22)/0.12))':eval=frame,volume=2.2[air];` +
        `[4:a]${MONO},highpass=f=1500,lowpass=f=6000,volume=volume='if(lt(t,0.20),pow(t/0.20,2.5),exp(-(t-0.20)/0.09))':eval=frame,volume=0.9[zip];` +
        `[5:a]${MONO},lowpass=f=300,volume=volume='if(lt(t,0.24),pow(t/0.24,2.0),exp(-(t-0.24)/0.10))':eval=frame,volume=1.2[low];` +
        `[fire_snap][fire_cloth][chirp][air][zip][low]amix=inputs=6:normalize=0:duration=longest,atrim=0:0.9,lowpass=f=6000,acompressor=threshold=-14dB:ratio=2.5:attack=1:release=90:makeup=1.8[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  skip_2: {
    dur: 0.46, fadeOut: 0.12,
    args: (raw) => [
      ...noise('white', 1511, 0.8), ...noise('white', 1512, 0.8),
      ...evalSrc('(sin(2*PI*(780*t-1250*t*t))+0.35*sin(2*PI*(1560*t-2500*t*t)))*exp(-44*t)', 0.8),
      ...noise('pink', 1513, 0.8), ...noise('white', 1514, 0.8), ...noise('brown', 1515, 0.8),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=1500,equalizer=f=3400:t=q:w=1.2:g=3,lowpass=f=7000,volume=volume='exp(-50*t)':eval=frame,volume=0.9[fire_snap];` +
        `[1:a]${MONO},bandpass=f=1900:width_type=o:w=1.1,volume=volume='exp(-40*t)':eval=frame,volume=1.5[fire_cloth];` +
        `[2:a]${MONO},lowpass=f=5200,volume=0.42[chirp];` +
        `[3:a]${MONO},highpass=f=350,lowpass=f=3200,volume=volume='if(lt(t,0.15),pow(t/0.15,2.0),exp(-(t-0.15)/0.10))':eval=frame,volume=2.2[air];` +
        `[4:a]${MONO},highpass=f=2000,lowpass=f=7000,volume=volume='if(lt(t,0.14),pow(t/0.14,2.5),exp(-(t-0.14)/0.075))':eval=frame,volume=1.0[zip];` +
        `[5:a]${MONO},lowpass=f=260,volume=volume='if(lt(t,0.16),pow(t/0.16,2.0),exp(-(t-0.16)/0.09))':eval=frame,volume=0.8[low];` +
        `[fire_snap][fire_cloth][chirp][air][zip][low]amix=inputs=6:normalize=0:duration=longest,atrim=0:0.8,lowpass=f=6500,acompressor=threshold=-14dB:ratio=2.5:attack=1:release=80:makeup=1.8[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Glide Weave open / close ----------------------------------------------------
  glide_open: {
    dur: 0.50, fadeOut: 0.14,
    args: (raw) => [
      ...noise('pink', 1601, 0.8), ...noise('white', 1602, 0.8), ...noise('white', 1603, 0.8), ...noise('brown', 1604, 0.8),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=200,lowpass=f=2200,volume=volume='if(lt(t,0.08),pow(t/0.08,1.8),exp(-(t-0.08)/0.12))':eval=frame,volume=2.4[snap];` +
        `[1:a]${MONO},bandpass=f=900:width_type=o:w=1.3,volume=volume='exp(-50*abs(t-0.07))+0.6*exp(-55*abs(t-0.155))':eval=frame,volume=2.2[flap];` +
        `[2:a]${MONO},highpass=f=800,lowpass=f=5000,volume=volume='min(1,pow(t/0.12,2))*exp(-max(0,t-0.12)/0.14)':eval=frame,volume=0.9[whoosh];` +
        `[3:a]${MONO},lowpass=f=250,volume=volume='exp(-18*t)':eval=frame,volume=1.4[thump];` +
        `[snap][flap][whoosh][thump]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.8,lowpass=f=6000,acompressor=threshold=-14dB:ratio=2.2:attack=2:release=110:makeup=1.8[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  glide_close: {
    dur: 0.42, fadeOut: 0.12,
    args: (raw) => [
      ...noise('pink', 1611, 0.75), ...noise('white', 1612, 0.75),
      ...evalSrc(`${sweep(88, 42, 22)}*exp(-24*t)`, 0.75), ...noise('pink', 1613, 0.75),
      '-filter_complex',
        `[0:a]${MONO},bandpass=f=700:width_type=o:w=1.35,volume=volume='if(lt(t,0.04),pow(t/0.04,1.5),exp(-(t-0.04)/0.05))+0.55*if(lt(t,0.17),pow(t/0.17,2.0),exp(-(t-0.17)/0.06))':eval=frame,volume=2.6[flap];` +
        `[1:a]${MONO},highpass=f=600,lowpass=f=3500,volume=volume='if(lt(t,0.05),pow(t/0.05,1.6),exp(-(t-0.05)/0.10))':eval=frame,volume=1.2[air];` +
        `[2:a]${MONO},volume=0.7[sub];` +
        `[3:a]${MONO},highpass=f=400,lowpass=f=1800,volume=volume='exp(-10*t)':eval=frame,volume=0.8[rustle];` +
        `[flap][air][sub][rustle]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.75,lowpass=f=4800,acompressor=threshold=-14dB:ratio=2.2:attack=2:release=110:makeup=1.8[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Glide loop: wind over cloth, seamless (A/B/C review candidates) -------------
  glide_loop_A: {
    loop: true, dur: 4.0,
    args: (raw) => {
      const D = 4.0, xf = 1.0;
      return [
        ...noise('pink', 1701, D + xf), ...noise('white', 1702, D + xf),
        ...noise('pink', 1703, D + xf), ...noise('brown', 1704, D + xf),
        '-filter_complex',
          wrapLayer(0, 'w1', 'highpass=f=80,lowpass=f=1200', `0.75+0.25*sin(2*PI*t/${D}+0.6)`, D, xf, 1.0) +
          wrapLayer(1, 'w2', 'highpass=f=1800,lowpass=f=4500', `0.6+0.4*(0.5+0.5*sin(2*PI*2*t/${D}+1.1))`, D, xf, 0.16) +
          wrapLayer(2, 'w3', 'bandpass=f=480:width_type=o:w=1.2', `0.45+0.55*abs(sin(2*PI*16*t/${D}))`, D, xf, 0.8) +
          wrapLayer(3, 'w4', 'lowpass=f=220,highpass=f=40', `0.7+0.3*sin(2*PI*t/${D}+2.0)`, D, xf, 0.45) +
          `[w1][w2][w3][w4]amix=inputs=4:normalize=0:duration=first,atrim=start=0:end=${D},asetpts=PTS-STARTPTS[out]`,
        '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
      ];
    },
  },
  glide_loop_B: {
    loop: true, dur: 3.0,
    args: (raw) => {
      const D = 3.0, xf = 1.0;
      return [
        ...noise('pink', 1711, D + xf), ...noise('white', 1712, D + xf),
        ...noise('pink', 1713, D + xf), ...noise('brown', 1714, D + xf),
        '-filter_complex',
          wrapLayer(0, 'w1', 'highpass=f=200,lowpass=f=2600', `0.72+0.28*sin(2*PI*2*t/${D}+0.4)`, D, xf, 1.0) +
          wrapLayer(1, 'w2', 'highpass=f=2400,lowpass=f=5500', `0.55+0.45*(0.5+0.5*sin(2*PI*3*t/${D}+1.3))`, D, xf, 0.30) +
          wrapLayer(2, 'w3', 'bandpass=f=900:width_type=o:w=0.9', `0.45+0.55*abs(sin(2*PI*21*t/${D}))`, D, xf, 0.7) +
          wrapLayer(3, 'w4', 'lowpass=f=180,highpass=f=50', `0.7+0.3*sin(2*PI*t/${D}+1.7)`, D, xf, 0.2) +
          `[w1][w2][w3][w4]amix=inputs=4:normalize=0:duration=first,atrim=start=0:end=${D},asetpts=PTS-STARTPTS[out]`,
        '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
      ];
    },
  },
  glide_loop_C: {
    loop: true, dur: 5.0,
    args: (raw) => {
      const D = 5.0, xf = 1.0;
      return [
        ...noise('brown', 1721, D + xf), ...noise('pink', 1722, D + xf),
        ...noise('pink', 1723, D + xf), ...noise('white', 1724, D + xf),
        '-filter_complex',
          wrapLayer(0, 'w1', 'lowpass=f=420,highpass=f=50', `0.72+0.28*sin(2*PI*t/${D}+0.2)`, D, xf, 1.4) +
          wrapLayer(1, 'w2', 'highpass=f=150,lowpass=f=900', `0.68+0.32*sin(2*PI*t/${D}+2.3)`, D, xf, 1.2) +
          wrapLayer(2, 'w3', 'bandpass=f=380:width_type=o:w=1.1', `0.35+0.65*abs(sin(2*PI*13*t/${D}))`, D, xf, 1.3) +
          wrapLayer(3, 'w4', 'highpass=f=1600,lowpass=f=4200', `0.5+0.5*(0.5+0.5*sin(2*PI*t/${D}+1.0))`, D, xf, 0.18) +
          `[w1][w2][w3][w4]amix=inputs=4:normalize=0:duration=first,atrim=start=0:end=${D},asetpts=PTS-STARTPTS[out]`,
        '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
      ];
    },
  },

  // --- Landing roll ----------------------------------------------------------------
  land_roll_1: {
    dur: 0.58, fadeOut: 0.16,
    args: (raw) => [
      ...evalSrc(`${sweep(105, 65, 20)}*exp(-24*t)`, 0.9),
      ...noise('brown', 1801, 0.9), ...noise('white', 1802, 0.9), ...noise('pink', 1803, 0.9), ...noise('white', 1804, 0.9),
      '-filter_complex',
        `[0:a]${MONO},volume=0.8[thump];` +
        `[1:a]${MONO},lowpass=f=320,volume=volume='exp(-16*t)':eval=frame,volume=1.5[body];` +
        `[2:a]${MONO},bandpass=f=800:width_type=o:w=1.3,volume=volume='exp(-45*t)':eval=frame,volume=2.2[slap];` +
        `[3:a]${MONO},highpass=f=350,lowpass=f=2600,volume=volume='if(lt(t,0.08),pow(t/0.08,1.5),exp(-(t-0.08)/0.16))*(0.55+0.45*abs(sin(2*PI*11*t)))':eval=frame,volume=1.8[scrape];` +
        `[4:a]${MONO},highpass=f=2000,lowpass=f=6000,volume=volume='exp(-14*t)*(0.4+0.6*abs(sin(2*PI*17*t)))':eval=frame,volume=0.6[grit];` +
        `[thump][body][slap][scrape][grit]amix=inputs=5:normalize=0:duration=longest,atrim=0:0.9,acompressor=threshold=-14dB:ratio=2.5:attack=1:release=100:makeup=1.8[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  land_roll_2: {
    dur: 0.68, fadeOut: 0.20,
    args: (raw) => [
      ...evalSrc('sin(2*PI*(88*t+58/18*(1-exp(-18*t))))*exp(-20*t)+if(gte(t,0.22),0.55*sin(2*PI*76*(t-0.22))*exp(-32*(t-0.22)),0)', 1.1),
      ...noise('brown', 1811, 1.1), ...noise('white', 1812, 1.1), ...noise('pink', 1813, 1.1), ...noise('white', 1814, 1.1),
      '-filter_complex',
        `[0:a]${MONO},volume=0.9[thump];` +
        `[1:a]${MONO},lowpass=f=280,volume=volume='exp(-12*t)':eval=frame,volume=2.0[body];` +
        `[2:a]${MONO},bandpass=f=700:width_type=o:w=1.3,volume=volume='exp(-40*t)':eval=frame,volume=2.0[slap];` +
        `[3:a]${MONO},highpass=f=300,lowpass=f=2200,volume=volume='if(lt(t,0.10),pow(t/0.10,1.5),exp(-(t-0.10)/0.24))*(0.5+0.5*abs(sin(2*PI*9*t)))':eval=frame,volume=2.2[scrape];` +
        `[4:a]${MONO},highpass=f=1800,lowpass=f=5500,volume=volume='exp(-10*t)*(0.5+0.5*abs(sin(2*PI*15*t)))':eval=frame,volume=0.6[grit];` +
        `[thump][body][slap][scrape][grit]amix=inputs=5:normalize=0:duration=longest,atrim=0:1.1,acompressor=threshold=-14dB:ratio=2.5:attack=1:release=120:makeup=1.8[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Zip-kick hit: body blow with low thump (A/B/C review candidates) ------------
  zip_hit_A: {
    dur: 0.42, fadeOut: 0.12,
    args: (raw) => [
      ...evalSrc(`${sweep(80, 62, 16)}*exp(-14*t)`, 0.8),
      ...noise('pink', 1901, 0.8), ...noise('white', 1902, 0.8), ...noise('brown', 1903, 0.8), ...noise('white', 1904, 0.8),
      '-filter_complex',
        `[0:a]${MONO},volume=1.0[sub];` +
        `[1:a]${MONO},bandpass=f=380:width_type=o:w=1.3,volume=volume='exp(-28*t)':eval=frame,volume=3.0[punch];` +
        `[2:a]${MONO},bandpass=f=1500:width_type=o:w=1.1,volume=volume='exp(-55*t)':eval=frame,volume=2.0[slap];` +
        `[3:a]${MONO},lowpass=f=500,volume=volume='exp(-15*t)':eval=frame,volume=1.3[leather];` +
        `[4:a]${MONO},highpass=f=2500,lowpass=f=6000,volume=volume='exp(-30*t)*(0.4+0.6*abs(sin(2*PI*67*t)))':eval=frame,volume=0.35[crackle];` +
        `[sub][punch][slap][leather][crackle]amix=inputs=5:normalize=0:duration=longest,atrim=0:0.8,lowpass=f=6000,acompressor=threshold=-12dB:ratio=3:attack=1:release=80:makeup=2.2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  zip_hit_B: {
    dur: 0.50, fadeOut: 0.16,
    args: (raw) => [
      ...evalSrc('sin(2*PI*(64*t+60/13*(1-exp(-13*t))))*exp(-10.5*t)+if(gte(t,0.10),0.4*sin(2*PI*48*(t-0.10))*exp(-8*(t-0.10)),0)', 0.95),
      ...noise('pink', 1911, 0.95), ...noise('white', 1912, 0.95), ...noise('brown', 1913, 0.95), ...noise('white', 1914, 0.95),
      '-filter_complex',
        `[0:a]${MONO},volume=1.05[sub];` +
        `[1:a]${MONO},bandpass=f=280:width_type=o:w=1.4,volume=volume='exp(-22*t)':eval=frame,volume=3.2[punch];` +
        `[2:a]${MONO},bandpass=f=1150:width_type=o:w=1.1,volume=volume='exp(-50*t)':eval=frame,volume=1.5[slap];` +
        `[3:a]${MONO},lowpass=f=420,volume=volume='exp(-11*t)':eval=frame,volume=2.0[leather];` +
        `[4:a]${MONO},highpass=f=2200,volume=volume='exp(-25*t)*(0.4+0.6*abs(sin(2*PI*59*t)))':eval=frame,volume=0.35[crackle];` +
        `[sub][punch][slap][leather][crackle]amix=inputs=5:normalize=0:duration=longest,atrim=0:0.95,lowpass=f=3800,acompressor=threshold=-12dB:ratio=3:attack=1:release=95:makeup=2.2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  zip_hit_C: {
    dur: 0.36, fadeOut: 0.09,
    args: (raw) => [
      ...evalSrc(`${sweep(98, 58, 20)}*exp(-20*t)`, 0.7),
      ...noise('pink', 1921, 0.7), ...noise('white', 1922, 0.7), ...noise('brown', 1923, 0.7),
      ...evalSrc('(sin(2*PI*880*t)+0.6*sin(2*PI*1430*t))*exp(-30*t)', 0.7),
      '-filter_complex',
        `[0:a]${MONO},volume=0.65[sub];` +
        `[1:a]${MONO},bandpass=f=520:width_type=o:w=1.2,volume=volume='exp(-34*t)':eval=frame,volume=2.8[punch];` +
        `[2:a]${MONO},bandpass=f=2300:width_type=o:w=1.0,volume=volume='exp(-45*t)':eval=frame,volume=3.2[slap];` +
        `[3:a]${MONO},lowpass=f=600,volume=volume='exp(-22*t)':eval=frame,volume=0.9[leather];` +
        `[4:a]${MONO},volume=0.35[ring];` +
        `[sub][punch][slap][leather][ring]amix=inputs=5:normalize=0:duration=longest,atrim=0:0.7,lowpass=f=8000,acompressor=threshold=-12dB:ratio=3:attack=1:release=70:makeup=2.2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Kinetic strike: lighter -----------------------------------------------------
  strike_1: {
    dur: 0.25, fadeOut: 0.07,
    args: (raw) => [
      ...noise('white', 2001, 0.5), ...noise('pink', 2002, 0.5),
      ...evalSrc(`${sweep(120, 40, 30)}*exp(-38*t)`, 0.5),
      ...evalSrc('(sin(2*PI*1100*t)+0.5*sin(2*PI*1760*t)+0.3*sin(2*PI*2530*t))*exp(-28*t)', 0.5),
      '-filter_complex',
        `[0:a]${MONO},bandpass=f=1900:width_type=o:w=1.0,volume=volume='exp(-60*t)':eval=frame,volume=3.0[snap];` +
        `[1:a]${MONO},bandpass=f=650:width_type=o:w=1.3,volume=volume='exp(-42*t)':eval=frame,volume=2.2[body];` +
        `[2:a]${MONO},volume=0.5[sub];` +
        `[3:a]${MONO},volume=0.12[ring];` +
        `[snap][body][sub][ring]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.5,lowpass=f=5500,acompressor=threshold=-12dB:ratio=2.5:attack=1:release=60:makeup=2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  strike_2: {
    dur: 0.30, fadeOut: 0.08,
    args: (raw) => [
      ...noise('white', 2011, 0.55), ...noise('pink', 2012, 0.55),
      ...evalSrc(`${sweep(100, 45, 26)}*exp(-30*t)`, 0.55),
      ...evalSrc('(sin(2*PI*760*t)+0.5*sin(2*PI*1216*t))*exp(-30*t)', 0.55),
      ...noise('brown', 2013, 0.55),
      '-filter_complex',
        `[0:a]${MONO},bandpass=f=1400:width_type=o:w=1.1,volume=volume='exp(-48*t)':eval=frame,volume=2.4[snap];` +
        `[1:a]${MONO},bandpass=f=480:width_type=o:w=1.3,volume=volume='exp(-34*t)':eval=frame,volume=2.6[body];` +
        `[2:a]${MONO},volume=0.8[sub];` +
        `[3:a]${MONO},volume=0.08[ring];` +
        `[4:a]${MONO},lowpass=f=350,volume=volume='exp(-30*t)':eval=frame,volume=0.8[lowbody];` +
        `[snap][body][sub][ring][lowbody]amix=inputs=5:normalize=0:duration=longest,atrim=0:0.55,lowpass=f=4200,acompressor=threshold=-12dB:ratio=2.5:attack=1:release=70:makeup=2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  strike_3: {
    dur: 0.20, fadeOut: 0.055,
    args: (raw) => [
      ...noise('white', 2021, 0.42), ...noise('pink', 2022, 0.42),
      ...evalSrc(`${sweep(140, 40, 35)}*exp(-45*t)`, 0.42),
      ...evalSrc('(sin(2*PI*1500*t)+0.5*sin(2*PI*2410*t))*exp(-34*t)', 0.42),
      '-filter_complex',
        `[0:a]${MONO},bandpass=f=2800:width_type=o:w=0.9,volume=volume='exp(-72*t)':eval=frame,volume=3.2[crack];` +
        `[1:a]${MONO},bandpass=f=900:width_type=o:w=1.2,volume=volume='exp(-55*t)':eval=frame,volume=1.8[body];` +
        `[2:a]${MONO},volume=0.35[sub];` +
        `[3:a]${MONO},volume=0.1[ring];` +
        `[crack][body][sub][ring]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.42,lowpass=f=6500,acompressor=threshold=-12dB:ratio=2.5:attack=1:release=50:makeup=2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Loom limbs deploy / retract -------------------------------------------------
  limb_out: {
    dur: 0.40, fadeOut: 0.09,
    args: (raw) => [
      ...noise('white', 2101, 0.7),
      ...evalSrc('(sin(2*PI*(240*t+600*t*t))+0.5*sin(2*PI*(480*t+1200*t*t)))*(0.7+0.3*sin(2*PI*63*t))*min(1,t/0.03)*exp(-4*t)', 0.7),
      ...noise('pink', 2102, 0.7),
      ...evalSrc('if(gte(t,0.24),sin(2*PI*(112*(t-0.24)+50*(1-exp(-30*(t-0.24)))))*exp(-30*(t-0.24)),0)', 0.7),
      ...noise('white', 2103, 0.7),
      ...evalSrc('if(gte(t,0.24),(sin(2*PI*1180*(t-0.24))+0.5*sin(2*PI*1890*(t-0.24)))*exp(-22*(t-0.24)),0)', 0.7),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=900,lowpass=f=4500,volume=volume='exp(-120*abs(t-0.0))+0.9*exp(-120*abs(t-0.07))+0.85*exp(-120*abs(t-0.14))+0.8*exp(-130*abs(t-0.20))':eval=frame,volume=2.2[ticks];` +
        `[1:a]${MONO},highpass=f=120,volume=0.32[servo];` +
        `[2:a]${MONO},highpass=f=900,lowpass=f=4000,volume=volume='min(1,t/0.04)*exp(-5*t)':eval=frame,volume=0.9[hiss];` +
        `[3:a]${MONO},volume=0.7[clunk];` +
        `[4:a]${MONO},bandpass=f=900:width_type=o:w=1.2,volume=volume='exp(-90*abs(t-0.24))':eval=frame,volume=2.0[click];` +
        `[5:a]${MONO},volume=0.22[ring];` +
        `[ticks][servo][hiss][clunk][click][ring]amix=inputs=6:normalize=0:duration=longest,atrim=0:0.7,lowpass=f=5500,acompressor=threshold=-14dB:ratio=2.5:attack=1:release=90:makeup=1.8[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  limb_in: {
    dur: 0.38, fadeOut: 0.09,
    args: (raw) => [
      ...noise('white', 2111, 0.65),
      ...evalSrc('if(lt(t,0.26),(sin(2*PI*(700*t-1200*t*t))+0.45*sin(2*PI*(1400*t-2400*t*t)))*(0.7+0.3*sin(2*PI*58*t))*exp(-5*t),0)', 0.65),
      ...noise('pink', 2112, 0.65),
      ...evalSrc('if(gte(t,0.24),sin(2*PI*(104*(t-0.24)+40*(1-exp(-28*(t-0.24)))))*exp(-34*(t-0.24)),0)', 0.65),
      ...noise('white', 2113, 0.65),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=900,lowpass=f=4200,volume=volume='0.75*exp(-110*abs(t-0.02))+0.65*exp(-110*abs(t-0.085))+0.6*exp(-115*abs(t-0.15))+0.55*exp(-120*abs(t-0.205))+1.0*exp(-130*abs(t-0.24))':eval=frame,volume=2.0[ticks];` +
        `[1:a]${MONO},highpass=f=120,volume=0.3[servo];` +
        `[2:a]${MONO},highpass=f=800,lowpass=f=3600,volume=volume='min(1,t/0.03)*exp(-6*t)':eval=frame,volume=0.8[hiss];` +
        `[3:a]${MONO},volume=0.65[clunk];` +
        `[4:a]${MONO},bandpass=f=850:width_type=o:w=1.2,volume=volume='exp(-95*abs(t-0.24))':eval=frame,volume=1.8[click];` +
        `[ticks][servo][hiss][clunk][click]amix=inputs=5:normalize=0:duration=longest,atrim=0:0.65,lowpass=f=5000,acompressor=threshold=-14dB:ratio=2.5:attack=1:release=90:makeup=1.8[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Loom limb stab: steel (A/B/C review candidates) ----------------------------
  limb_stab_A: {
    dur: 0.32, fadeOut: 0.09,
    args: (raw) => [
      ...evalSrc(partials(620, [1, 1.42, 2.07, 2.71, 3.56, 4.73, 6.1], [18, 22, 26, 30, 36, 44, 52], [0.5, 0.42, 0.36, 0.28, 0.2, 0.13, 0.08]), 0.65),
      ...noise('white', 2201, 0.65), ...noise('white', 2202, 0.65),
      ...evalSrc(`${sweep(130, 60, 26)}*exp(-30*t)`, 0.65), ...noise('pink', 2203, 0.65),
      '-filter_complex',
        `[0:a]${MONO},lowpass=f=7000,volume=0.55[metal];` +
        `[1:a]${MONO},highpass=f=1800,lowpass=f=8000,volume=volume='exp(-70*t)':eval=frame,volume=1.8[tr];` +
        `[2:a]${MONO},highpass=f=3000,lowpass=f=9000,volume=volume='exp(-35*t)':eval=frame,volume=0.5[shing];` +
        `[3:a]${MONO},volume=0.8[thunk];` +
        `[4:a]${MONO},bandpass=f=1300:width_type=o:w=0.9,volume=volume='exp(-20*t)':eval=frame,volume=1.0[scrape];` +
        `[metal][tr][shing][thunk][scrape]amix=inputs=5:normalize=0:duration=longest,atrim=0:0.65,lowpass=f=8000,acompressor=threshold=-14dB:ratio=2.2:attack=1:release=80:makeup=1.8[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  limb_stab_B: {
    dur: 0.26, fadeOut: 0.06,
    args: (raw) => [
      ...evalSrc(partials(880, [1, 1.45, 2.1, 2.83, 3.7, 4.9], [26, 30, 35, 42, 50, 60], [0.45, 0.38, 0.3, 0.22, 0.15, 0.1]), 0.55),
      ...noise('white', 2211, 0.55), ...noise('white', 2212, 0.55),
      ...evalSrc(`${sweep(150, 65, 30)}*exp(-36*t)`, 0.55), ...noise('pink', 2213, 0.55),
      '-filter_complex',
        `[0:a]${MONO},lowpass=f=8500,volume=0.45[metal];` +
        `[1:a]${MONO},highpass=f=2400,lowpass=f=8000,volume=volume='exp(-85*t)':eval=frame,volume=2.0[tr];` +
        `[2:a]${MONO},highpass=f=3800,lowpass=f=9500,volume=volume='exp(-42*t)':eval=frame,volume=0.7[shing];` +
        `[3:a]${MONO},volume=0.65[thunk];` +
        `[4:a]${MONO},bandpass=f=1700:width_type=o:w=0.9,volume=volume='exp(-26*t)':eval=frame,volume=0.9[scrape];` +
        `[metal][tr][shing][thunk][scrape]amix=inputs=5:normalize=0:duration=longest,atrim=0:0.55,lowpass=f=8500,acompressor=threshold=-14dB:ratio=2.2:attack=1:release=60:makeup=1.8[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  limb_stab_C: {
    dur: 0.42, fadeOut: 0.12,
    args: (raw) => [
      ...evalSrc(partials(410, [1, 1.4, 2.03, 2.65, 3.48, 4.55, 5.9], [12, 15, 18, 22, 27, 33, 40], [0.55, 0.46, 0.38, 0.3, 0.22, 0.15, 0.09]), 0.8),
      ...noise('white', 2221, 0.8), ...noise('white', 2222, 0.8),
      ...evalSrc(`${sweep(105, 58, 20)}*exp(-22*t)`, 0.8), ...noise('pink', 2223, 0.8), ...noise('brown', 2224, 0.8),
      '-filter_complex',
        `[0:a]${MONO},lowpass=f=5500,volume=0.6[metal];` +
        `[1:a]${MONO},highpass=f=1400,lowpass=f=6500,volume=volume='exp(-55*t)':eval=frame,volume=1.6[tr];` +
        `[2:a]${MONO},highpass=f=2600,volume=volume='exp(-28*t)':eval=frame,volume=0.5[shing];` +
        `[3:a]${MONO},volume=1.1[thunk];` +
        `[4:a]${MONO},bandpass=f=1000:width_type=o:w=0.9,volume=volume='exp(-15*t)':eval=frame,volume=1.2[scrape];` +
        `[5:a]${MONO},lowpass=f=380,volume=volume='exp(-16*t)':eval=frame,volume=0.9[body];` +
        `[metal][tr][shing][thunk][scrape][body]amix=inputs=6:normalize=0:duration=longest,atrim=0:0.8,lowpass=f=6500,acompressor=threshold=-14dB:ratio=2.2:attack=1:release=95:makeup=1.8[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Kinetic weave absorb: resonant ring -----------------------------------------
  weave_absorb_1: {
    dur: 0.72, fadeOut: 0.20,
    args: (raw) => [
      ...evalSrc(partials(392, [1, 1.5, 2.02, 2.76, 3.41, 4.52, 5.9], [5.5, 6.5, 7.5, 9, 11, 13, 16], [0.5, 0.44, 0.38, 0.3, 0.23, 0.16, 0.1], 0.006), 1.0),
      ...evalSrc(`${sweep(110, 50, 30)}*exp(-30*t)`, 1.0),
      ...noise('white', 2301, 1.0),
      ...evalSrc('sin(2*PI*(120*t+45*t*t))*exp(-4*t)*min(1,t/0.05)', 1.0),
      '-filter_complex',
        `[0:a]${MONO},lowpass=f=8000,volume=0.75[ring];` +
        `[1:a]${MONO},volume=0.5[thud];` +
        `[2:a]${MONO},highpass=f=2500,lowpass=f=7000,volume=volume='exp(-12*t)':eval=frame,volume=0.22[shimmer];` +
        `[3:a]${MONO},volume=0.28[rise];` +
        `[ring][thud][shimmer][rise]amix=inputs=4:normalize=0:duration=longest,atrim=0:1.0,acompressor=threshold=-18dB:ratio=1.8:attack=8:release=200:makeup=1.2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  weave_absorb_2: {
    dur: 0.62, fadeOut: 0.18,
    args: (raw) => [
      ...evalSrc(partials(587, [1, 1.48, 2.05, 2.68, 3.58, 4.67, 5.8], [6, 7, 8.5, 10, 12, 15, 18], [0.48, 0.42, 0.35, 0.28, 0.2, 0.14, 0.09], 0.005), 0.9),
      ...evalSrc(`${sweep(130, 55, 34)}*exp(-36*t)`, 0.9),
      ...noise('white', 2311, 0.9),
      ...evalSrc('sin(2*PI*(160*t+60*t*t))*exp(-5*t)*min(1,t/0.04)', 0.9),
      '-filter_complex',
        `[0:a]${MONO},lowpass=f=9000,volume=0.72[ring];` +
        `[1:a]${MONO},volume=0.38[thud];` +
        `[2:a]${MONO},highpass=f=3000,lowpass=f=8000,volume=volume='exp(-11*t)':eval=frame,volume=0.3[shimmer];` +
        `[3:a]${MONO},volume=0.22[rise];` +
        `[ring][thud][shimmer][rise]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.9,acompressor=threshold=-18dB:ratio=1.8:attack=8:release=180:makeup=1.2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Kinetic weave release: low sonic bloom (A/B/C review candidates) ------------
  weave_release_A: {
    dur: 1.15, fadeOut: 0.35,
    args: (raw) => [
      ...evalSrc('sin(2*PI*(46*t+26/3.2*(1-exp(-3.2*t))))*min(1,pow(t/0.18,1.5))*exp(-2.1*t)', 1.8),
      ...evalSrc('(0.5*sin(2*PI*73*t)+0.35*sin(2*PI*109.5*t)+0.25*sin(2*PI*146*t)+0.18*sin(2*PI*219*t))*min(1,pow(t/0.12,1.4))*exp(-2.4*t)', 1.8),
      ...noise('pink', 2401, 1.8), ...noise('white', 2402, 1.8),
      ...evalSrc(partials(196, [1, 1.5, 2.01, 2.72, 3.6], [4, 5, 6, 8, 10], [0.35, 0.3, 0.25, 0.18, 0.12], 0.005), 1.8),
      '-filter_complex',
        `[0:a]${MONO},volume=0.95[sub];` +
        `[1:a]${MONO},lowpass=f=1200,volume=0.55[bloom];` +
        `[2:a]${MONO},highpass=f=300,lowpass=f=3800,volume=volume='min(1,pow(t/0.16,2))*exp(-max(0,t-0.16)/0.35)':eval=frame,volume=0.9[air];` +
        `[3:a]${MONO},highpass=f=1200,lowpass=f=5000,volume=volume='min(1,pow(t/0.10,2))*exp(-max(0,t-0.10)/0.18)':eval=frame,volume=0.35[bloom_air];` +
        `[4:a]${MONO},volume=0.35[ring];` +
        `[sub][bloom][air][bloom_air][ring]amix=inputs=5:normalize=0:duration=longest,atrim=0:1.8,lowpass=f=5000,acompressor=threshold=-18dB:ratio=2:attack=8:release=220:makeup=1.5[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  weave_release_B: {
    dur: 1.35, fadeOut: 0.45,
    args: (raw) => [
      ...evalSrc('sin(2*PI*(34*t+22/2.5*(1-exp(-2.5*t))))*min(1,pow(t/0.22,1.5))*exp(-1.6*t)', 2.1),
      ...evalSrc('(0.5*sin(2*PI*55*t)+0.34*sin(2*PI*82.5*t)+0.24*sin(2*PI*110*t)+0.16*sin(2*PI*165*t))*min(1,pow(t/0.16,1.4))*exp(-2.0*t)', 2.1),
      ...noise('pink', 2411, 2.1), ...noise('white', 2412, 2.1),
      ...evalSrc(partials(147, [1, 1.5, 2.01, 2.72, 3.6], [3, 4, 5, 6.5, 8], [0.35, 0.3, 0.25, 0.18, 0.12], 0.005), 2.1),
      '-filter_complex',
        `[0:a]${MONO},volume=1.0[sub];` +
        `[1:a]${MONO},lowpass=f=800,volume=0.5[bloom];` +
        `[2:a]${MONO},highpass=f=220,lowpass=f=2600,volume=volume='min(1,pow(t/0.22,2))*exp(-max(0,t-0.22)/0.45)':eval=frame,volume=0.40[air];` +
        `[3:a]${MONO},highpass=f=1000,lowpass=f=5000,volume=volume='min(1,pow(t/0.14,2))*exp(-max(0,t-0.14)/0.20)':eval=frame,volume=0.15[bloom_air];` +
        `[4:a]${MONO},volume=0.3[ring];` +
        `[sub][bloom][air][bloom_air][ring]amix=inputs=5:normalize=0:duration=longest,atrim=0:2.1,acompressor=threshold=-18dB:ratio=2:attack=10:release=260:makeup=1.5[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  weave_release_C: {
    dur: 1.05, fadeOut: 0.30,
    args: (raw) => [
      ...evalSrc('sin(2*PI*(52*t+24/3.8*(1-exp(-3.8*t))))*min(1,pow(t/0.14,1.5))*exp(-2.6*t)', 1.7),
      ...evalSrc('(0.35*sin(2*PI*73*t)+0.3*sin(2*PI*146*t)+0.26*sin(2*PI*220*t)+0.22*sin(2*PI*293*t)+0.16*sin(2*PI*392*t))*min(1,pow(t/0.08,1.5))*exp(-2.2*t)', 1.7),
      ...noise('pink', 2421, 1.7), ...noise('white', 2422, 1.7),
      ...evalSrc(partials(294, [1, 1.5, 2.04, 2.74, 3.6], [4.5, 5.5, 7, 9, 11], [0.4, 0.34, 0.28, 0.2, 0.13], 0.005), 1.7),
      '-filter_complex',
        `[0:a]${MONO},volume=0.55[sub];` +
        `[1:a]${MONO},lowpass=f=2400,volume=0.8[bloom];` +
        `[2:a]${MONO},highpass=f=400,lowpass=f=5000,volume=volume='min(1,pow(t/0.12,2))*exp(-max(0,t-0.12)/0.25)':eval=frame,volume=1.1[air];` +
        `[3:a]${MONO},highpass=f=1800,lowpass=f=8000,volume=volume='min(1,pow(t/0.08,2))*exp(-max(0,t-0.08)/0.14)':eval=frame,volume=0.7[bloom_air];` +
        `[4:a]${MONO},volume=0.5[ring];` +
        `[sub][bloom][air][bloom_air][ring]amix=inputs=5:normalize=0:duration=longest,atrim=0:1.7,acompressor=threshold=-18dB:ratio=2:attack=6:release=180:makeup=1.5[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Kinetic weave hum: metallic micro-weave drone, seamless loop ---------------
  weave_hum: {
    loop: true, dur: 3.0,
    args: (raw) => {
      const D = 3.0, xf = 1.0;
      // Frequencies are exact multiples of 1/D (84 = 252/3, 84.3333 = 253/3 ...) so the partials close their phase over the loop.
      const drone = '(0.28*sin(2*PI*84*t)+0.16*sin(2*PI*84.333333*t)+0.12*sin(2*PI*126*t)+0.10*sin(2*PI*168*t)+0.05*sin(2*PI*210*t)+0.03*sin(2*PI*252*t)+0.015*sin(2*PI*336*t))*(0.85+0.15*sin(2*PI*t/3+0.7))';
      return [
        ...evalSrc(drone, D), ...noise('pink', 2501, D + xf), ...noise('white', 2502, D + xf),
        '-filter_complex',
          `[0:a]${MONO}[drone];` +
          wrapLayer(1, 'h1', 'highpass=f=150,lowpass=f=900', `0.7+0.3*sin(2*PI*t/${D}+0.3)`, D, xf, 0.55) +
          wrapLayer(2, 'h2', 'highpass=f=3000,lowpass=f=5500', `0.5+0.5*sin(2*PI*3*t/${D}+1.0)`, D, xf, 0.04) +
          `[drone][h1][h2]amix=inputs=3:normalize=0:duration=first,atrim=start=0:end=${D},asetpts=PTS-STARTPTS[out]`,
        '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
      ];
    },
  },

  // --- Kinetic weave crackle at max stacks ---------------------------------------
  weave_crackle: {
    dur: 0.50, fadeOut: 0.12,
    args: (raw) => [
      ...noise('white', 2601, 0.85), ...noise('white', 2602, 0.85), ...noise('pink', 2603, 0.85),
      ...evalSrc('sin(2*PI*(95*t+30*t*t))*exp(-8*t)*min(1,t/0.03)', 0.85),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=1800,lowpass=f=6500,volume=volume='exp(-10*t)*(pow(abs(sin(2*PI*47*t)),6)*pow(abs(sin(2*PI*79*t+1)),4)+0.5*pow(abs(sin(2*PI*113*t)),10))':eval=frame,volume=3.0[crack1];` +
        `[1:a]${MONO},bandpass=f=3200:width_type=o:w=1.0,volume=volume='exp(-8*t)*pow(abs(sin(2*PI*61*t+0.4)),6)*pow(abs(sin(2*PI*97*t)),3)':eval=frame,volume=3.5[ting];` +
        `[2:a]${MONO},bandpass=f=900:width_type=o:w=1.2,volume=volume='exp(-12*t)*pow(abs(sin(2*PI*37*t)),8)':eval=frame,volume=2.0[zap];` +
        `[3:a]${MONO},lowpass=f=500,volume=0.22[hum];` +
        `[crack1][ting][zap][hum]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.85,lowpass=f=7000,acompressor=threshold=-14dB:ratio=3:attack=1:release=50:makeup=2.0[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Ultra Kinetic on / off ------------------------------------------------------
  kinetic_on: {
    dur: 0.48, fadeOut: 0.14,
    args: (raw) => [
      ...evalSrc('(sin(2*PI*(70*t+160*t*t))+0.5*sin(2*PI*(140*t+320*t*t))+0.25*sin(2*PI*(210*t+480*t*t)))*min(1,pow(t/0.10,1.2))*exp(-max(0,t-0.10)/0.25)', 0.85),
      ...noise('pink', 2701, 0.85), ...noise('white', 2702, 0.85),
      ...evalSrc('if(gte(t,0.08),sin(2*PI*84*(t-0.08))*exp(-30*(t-0.08)),0)', 0.85),
      '-filter_complex',
        `[0:a]${MONO},lowpass=f=2500,volume=0.6[rise];` +
        `[1:a]${MONO},highpass=f=250,lowpass=f=3500,volume=volume='min(1,pow(t/0.12,2))*exp(-max(0,t-0.12)/0.20)':eval=frame,volume=1.3[swell];` +
        `[2:a]${MONO},highpass=f=2500,lowpass=f=7000,volume=volume='min(1,pow(t/0.15,3))*exp(-max(0,t-0.15)/0.12)':eval=frame,volume=0.35[shimmer];` +
        `[3:a]${MONO},volume=0.45[thump];` +
        `[rise][swell][shimmer][thump]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.85,lowpass=f=6500,acompressor=threshold=-16dB:ratio=2:attack=4:release=140:makeup=1.6[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  kinetic_off: {
    dur: 0.45, fadeOut: 0.14,
    args: (raw) => [
      ...evalSrc('sin(2*PI*(210*t-150*t*t))*min(1,t/0.02)*exp(-6*t)', 0.8),
      ...evalSrc(`${sweep(95, 50, 22)}*exp(-22*t)`, 0.8),
      ...noise('pink', 2711, 0.8), ...noise('white', 2712, 0.8),
      '-filter_complex',
        `[0:a]${MONO},lowpass=f=2200,volume=0.5[fall];` +
        `[1:a]${MONO},volume=0.55[thud];` +
        `[2:a]${MONO},highpass=f=300,lowpass=f=2800,volume=volume='exp(-9*t)':eval=frame,volume=0.9[breath];` +
        `[3:a]${MONO},bandpass=f=1500:width_type=o:w=1.2,volume=volume='exp(-80*abs(t-0.005))':eval=frame,volume=0.6[click];` +
        `[fall][thud][breath][click]amix=inputs=4:normalize=0:duration=longest,atrim=0:0.8,acompressor=threshold=-16dB:ratio=2:attack=4:release=120:makeup=1.6[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Loom Rush start / hit -------------------------------------------------------
  rush_start: {
    dur: 0.60, fadeOut: 0.18,
    args: (raw) => [
      ...noise('white', 2801, 1.0), ...noise('white', 2802, 1.0),
      ...evalSrc('(sin(2*PI*(700*t-1150*t*t))+0.35*sin(2*PI*(1400*t-2300*t*t)))*exp(-38*t)', 1.0),
      ...noise('pink', 2803, 1.0),
      ...evalSrc('(sin(2*PI*(85*t+140*t*t))+0.45*sin(2*PI*(170*t+280*t*t)))*min(1,pow(t/0.08,1.5))*exp(-max(0,t-0.08)/0.28)', 1.0),
      ...noise('white', 2804, 1.0),
      '-filter_complex',
        `[0:a]${MONO},bandpass=f=1800:width_type=o:w=1.1,volume=volume='exp(-45*t)':eval=frame,volume=2.4[thwip];` +
        `[1:a]${MONO},bandpass=f=1500:width_type=o:w=1.2,volume=volume='exp(-34*t)':eval=frame,volume=1.4[cloth];` +
        `[2:a]${MONO},lowpass=f=4500,volume=0.45[chirp];` +
        `[3:a]${MONO},highpass=f=250,lowpass=f=3200,volume=volume='min(1,pow(t/0.16,2))*exp(-max(0,t-0.16)/0.18)':eval=frame,volume=2.0[whoosh];` +
        `[4:a]${MONO},lowpass=f=2200,volume=0.6[thrum];` +
        `[5:a]${MONO},highpass=f=1800,lowpass=f=7000,volume=volume='min(1,pow(t/0.10,2.5))*exp(-max(0,t-0.10)/0.12)':eval=frame,volume=0.6[air];` +
        `[thwip][cloth][chirp][whoosh][thrum][air]amix=inputs=6:normalize=0:duration=longest,atrim=0:1.0,acompressor=threshold=-14dB:ratio=2.5:attack=1:release=100:makeup=1.9[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  rush_hit_A: {
    dur: 0.46, fadeOut: 0.13,
    args: (raw) => [
      ...evalSrc(`${sweep(72, 60, 15)}*exp(-13*t)`, 0.85),
      ...noise('pink', 2901, 0.85), ...noise('white', 2902, 0.85),
      ...evalSrc(partials(520, [1, 1.5, 2.05, 2.7, 3.6], [14, 18, 22, 28, 34], [0.4, 0.34, 0.28, 0.2, 0.12]), 0.85),
      ...noise('white', 2903, 0.85),
      '-filter_complex',
        `[0:a]${MONO},volume=1.0[sub];` +
        `[1:a]${MONO},bandpass=f=420:width_type=o:w=1.3,volume=volume='exp(-26*t)':eval=frame,volume=3.0[punch];` +
        `[2:a]${MONO},bandpass=f=2200:width_type=o:w=1.0,volume=volume='exp(-60*t)':eval=frame,volume=2.0[crack];` +
        `[3:a]${MONO},volume=0.3[ring];` +
        `[4:a]${MONO},highpass=f=2500,lowpass=f=6500,volume=volume='exp(-25*t)*(0.4+0.6*abs(sin(2*PI*67*t)))':eval=frame,volume=0.35[grit];` +
        `[sub][punch][crack][ring][grit]amix=inputs=5:normalize=0:duration=longest,atrim=0:0.85,lowpass=f=6500,acompressor=threshold=-12dB:ratio=3:attack=1:release=85:makeup=2.2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  rush_hit_B: {
    dur: 0.40, fadeOut: 0.10,
    args: (raw) => [
      ...evalSrc(`${sweep(84, 54, 18)}*exp(-17*t)`, 0.78),
      ...noise('pink', 2911, 0.78), ...noise('white', 2912, 0.78),
      ...evalSrc(partials(680, [1, 1.46, 2.0, 2.75, 3.8], [18, 22, 27, 34, 42], [0.38, 0.32, 0.26, 0.18, 0.1]), 0.78),
      ...noise('white', 2913, 0.78),
      '-filter_complex',
        `[0:a]${MONO},volume=0.9[sub];` +
        `[1:a]${MONO},bandpass=f=520:width_type=o:w=1.2,volume=volume='exp(-30*t)':eval=frame,volume=2.8[punch];` +
        `[2:a]${MONO},bandpass=f=2600:width_type=o:w=0.95,volume=volume='exp(-60*t)':eval=frame,volume=2.4[crack];` +
        `[3:a]${MONO},volume=0.28[ring];` +
        `[4:a]${MONO},bandpass=f=1800:width_type=o:w=1.0,volume=volume='exp(-65*abs(t-0.035))':eval=frame,volume=1.6[crack2];` +
        `[sub][punch][crack][ring][crack2]amix=inputs=5:normalize=0:duration=longest,atrim=0:0.78,lowpass=f=6500,acompressor=threshold=-12dB:ratio=3:attack=1:release=75:makeup=2.2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
};

// Wired pack files: [pack filename, design id]. Review-chosen designs are first in their role.
const WIRED = [
  // line_fire: chosen A (numbers: centroid nearest the dry-silk target ~2.4 kHz, shortest clean tail)
  ['skein_line_fire_01.wav', 'line_fire_A'],
  ['skein_line_fire_02.wav', 'line_fire_B'],
  ['skein_line_fire_03.wav', 'line_fire_C'],
  ['skein_line_hit_01.wav', 'line_hit_1'],
  ['skein_line_hit_02.wav', 'line_hit_2'],
  ['skein_line_taut_01.wav', 'line_taut_1'],
  ['skein_line_taut_02.wav', 'line_taut_2'],
  ['skein_line_release_01.wav', 'line_release_1'],
  ['skein_line_release_02.wav', 'line_release_2'],
  ['skein_skip_01.wav', 'skip_1'],
  ['skein_skip_02.wav', 'skip_2'],
  ['skein_glide_open.wav', 'glide_open'],
  ['skein_glide_close.wav', 'glide_close'],
  // glide_loop: chosen A (balanced wind; lowest seam ratio and mid-band centroid)
  ['skein_glide_loop.wav', 'glide_loop_A'],
  ['skein_land_roll_01.wav', 'land_roll_1'],
  ['skein_land_roll_02.wav', 'land_roll_2'],
  // zip_hit: chosen A (balanced sub + punch, centroid between B and C)
  ['skein_zip_hit_01.wav', 'zip_hit_A'],
  ['skein_zip_hit_02.wav', 'zip_hit_B'],
  ['skein_zip_hit_03.wav', 'zip_hit_C'],
  ['skein_strike_01.wav', 'strike_1'],
  ['skein_strike_02.wav', 'strike_2'],
  ['skein_strike_03.wav', 'strike_3'],
  ['skein_limb_out.wav', 'limb_out'],
  ['skein_limb_in.wav', 'limb_in'],
  // limb_stab: chosen A (balanced steel ring + thunk)
  ['skein_limb_stab_01.wav', 'limb_stab_A'],
  ['skein_limb_stab_02.wav', 'limb_stab_B'],
  ['skein_limb_stab_03.wav', 'limb_stab_C'],
  ['skein_weave_absorb_01.wav', 'weave_absorb_1'],
  ['skein_weave_absorb_02.wav', 'weave_absorb_2'],
  // weave_release: chosen A (balanced sub + bloom + ring), second B (deeper)
  ['skein_weave_release_01.wav', 'weave_release_A'],
  ['skein_weave_release_02.wav', 'weave_release_B'],
  ['skein_weave_hum.wav', 'weave_hum'],
  ['skein_weave_crackle.wav', 'weave_crackle'],
  ['skein_kinetic_on.wav', 'kinetic_on'],
  ['skein_kinetic_off.wav', 'kinetic_off'],
  ['skein_rush_start.wav', 'rush_start'],
  ['skein_rush_hit_01.wav', 'rush_hit_A'],
  ['skein_rush_hit_02.wav', 'rush_hit_B'],
];

const REVIEW_GROUPS = {
  line_fire: ['line_fire_A', 'line_fire_B', 'line_fire_C'],
  glide_loop: ['glide_loop_A', 'glide_loop_B', 'glide_loop_C'],
  zip_hit: ['zip_hit_A', 'zip_hit_B', 'zip_hit_C'],
  weave_release: ['weave_release_A', 'weave_release_B', 'weave_release_C'],
  limb_stab: ['limb_stab_A', 'limb_stab_B', 'limb_stab_C'],
};

const LOOP_FILES = new Set(['skein_glide_loop.wav', 'skein_weave_hum.wav']);
const LOOP_DESIGNS = new Set(['glide_loop_A', 'glide_loop_B', 'glide_loop_C', 'weave_hum']);

// ---------------------------------------------------------------------------
// Measuring: decode to f32 for onset / seam / spectral centroid, ffmpeg astats + ebur128 for peak/rms/LUFS
// ---------------------------------------------------------------------------
async function decodeF32(wavPath, tmpDir, tag) {
  const raw = path.join(tmpDir, `${tag}.f32`);
  await ffmpeg(['-i', wavPath, '-ac', '1', '-ar', String(SR), '-f', 'f32le', raw], `decode ${tag}`);
  const buf = fs.readFileSync(raw);
  const x = new Float32Array(buf.length / 4);
  for (let i = 0; i < x.length; i++) x[i] = buf.readFloatLE(i * 4);
  fs.rmSync(raw, { force: true });
  return x;
}

function findOnset(x) {
  let peak = 0;
  for (let i = 0; i < x.length; i++) {
    const a = Math.abs(x[i]);
    if (a > peak) peak = a;
  }
  if (peak <= 0) return { peak, onset: 0 };
  const th = peak * Math.pow(10, ONSET_REL_DB / 20);
  // Sample-accurate onset: first sample above -40 dB relative to peak (so the 1.2 ms cubic fade-in starts on it).
  for (let i = 0; i < x.length; i++) {
    if (Math.abs(x[i]) >= th) return { peak, onset: i };
  }
  return { peak, onset: 0 };
}

/** Energy-weighted spectral centroid (Hz) from a 2048-point Hann-windowed FFT, magnitude weighting. */
function spectralCentroid(x) {
  const N = 2048;
  if (x.length < N) return NaN;
  const re = new Float64Array(N);
  const im = new Float64Array(N);
  const win = new Float64Array(N);
  for (let i = 0; i < N; i++) win[i] = 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (N - 1));
  let num = 0;
  let den = 0;
  for (let off = 0; off + N <= x.length; off += 1024) {
    for (let i = 0; i < N; i++) {
      re[i] = x[off + i] * win[i];
      im[i] = 0;
    }
    // iterative radix-2 FFT
    for (let i = 1, j = 0; i < N; i++) {
      let bit = N >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) {
        let tr = re[i]; re[i] = re[j]; re[j] = tr;
        let ti = im[i]; im[i] = im[j]; im[j] = ti;
      }
    }
    for (let len = 2; len <= N; len <<= 1) {
      const ang = (-2 * Math.PI) / len;
      const wr = Math.cos(ang);
      const wi = Math.sin(ang);
      for (let i = 0; i < N; i += len) {
        let cr = 1;
        let ci = 0;
        for (let k = 0; k < len / 2; k++) {
          const ur = re[i + k];
          const ui = im[i + k];
          const vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci;
          const vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
          re[i + k] = ur + vr;
          im[i + k] = ui + vi;
          re[i + k + len / 2] = ur - vr;
          im[i + k + len / 2] = ui - vi;
          const ncr = cr * wr - ci * wi;
          ci = cr * wi + ci * wr;
          cr = ncr;
        }
      }
    }
    for (let k = 1; k < N / 2; k++) {
      const mag = Math.sqrt(re[k] * re[k] + im[k] * im[k]);
      num += mag * ((k * SR) / N);
      den += mag;
    }
  }
  return den > 0 ? num / den : NaN;
}

async function measureFile(wavPath, tmpDir, tag) {
  const res = await ffmpeg(['-nostats', '-i', wavPath, '-af', 'astats=metadata=0', '-f', 'null', '-'], `astats ${tag}`, 'info');
  const allPeak = [...res.stderr.matchAll(/Peak level dB:\s*(-?[\d.]+)/g)];
  const peakDb = allPeak.length ? parseFloat(allPeak[allPeak.length - 1][1]) : NaN;
  const allRms = [...res.stderr.matchAll(/RMS level dB:\s*(-?[\d.]+)/g)];
  const rmsDb = allRms.length ? parseFloat(allRms[allRms.length - 1][1]) : NaN;
  const lufsRes = await ffmpeg(['-nostats', '-i', wavPath, '-af', 'ebur128=peak=true', '-f', 'null', '-'], `lufs ${tag}`, 'info');
  const lufsAll = [...lufsRes.stderr.matchAll(/I:\s*(-?[\d.]+)\s*LUFS/g)];
  const lufs = lufsAll.length ? parseFloat(lufsAll[lufsAll.length - 1][1]) : NaN;
  const samples = await decodeF32(wavPath, tmpDir, tag + '_m');
  const frames = samples.length;
  const { onset } = findOnset(samples);
  let seam = NaN;
  let seamDelta = NaN;
  let seamPct = NaN;
  if (frames > 2) {
    const diffs = new Float32Array(frames - 1);
    let sum = 0;
    for (let i = 1; i < frames; i++) {
      const d = Math.abs(samples[i] - samples[i - 1]);
      diffs[i - 1] = d;
      sum += d;
    }
    seamDelta = Math.abs(samples[0] - samples[frames - 1]);
    seam = seamDelta / Math.max(1e-6, sum / (frames - 1));
    let below = 0;
    for (let i = 0; i < diffs.length; i++) if (diffs[i] <= seamDelta) below++;
    seamPct = (below / diffs.length) * 100;
  }
  // Edge level: loudest sample among the first/last 2 samples (click check on one-shots).
  const edge = Math.max(Math.abs(samples[0]), Math.abs(samples[1] || 0), Math.abs(samples[frames - 1]), Math.abs(samples[frames - 2] || 0));
  const edgeDb = edge > 0 ? 20 * Math.log10(edge) : -Infinity;
  return {
    dur: frames / SR,
    peakDb,
    rmsDb,
    lufs,
    onsetMs: (onset / SR) * 1000,
    centroid: spectralCentroid(samples),
    seam,
    seamDelta,
    seamPct,
    peakLin: Math.pow(10, peakDb / 20),
    edgeDb,
  };
}

// ---------------------------------------------------------------------------
// Finalizing
// ---------------------------------------------------------------------------
async function measurePeakDb(wavPath, tmpDir, tag) {
  const res = await ffmpeg(['-nostats', '-i', wavPath, '-af', 'astats=metadata=0', '-f', 'null', '-'], `peak ${tag}`, 'info');
  const all = [...res.stderr.matchAll(/Peak level dB:\s*(-?[\d.]+)/g)];
  if (!all.length) throw new Error(`no peak from astats for ${wavPath}`);
  return parseFloat(all[all.length - 1][1]);
}

async function finalizeOneShot(raw, out, spec, tmpDir) {
  const x = await decodeF32(raw, tmpDir, path.basename(out) + '_raw');
  const { peak, onset } = findOnset(x);
  if (peak <= 0) throw new Error(`silent raw for ${out}`);
  const len = Math.round(spec.dur * SR);
  const fade = Math.round((spec.fadeOut || 0) * SR);
  if (onset + len > x.length) throw new Error(`${path.basename(out)}: raw too short (${x.length} samples, need ${onset + len})`);
  let peakAfter = 0;
  for (let i = 0; i < len; i++) {
    let g = 1;
    if (fade > 0 && i >= len - fade) g = Math.max(0, (len - 1 - i) / (fade - 1));
    const a = Math.abs(x[onset + i] * g);
    if (a > peakAfter) peakAfter = a;
  }
  let gainDb = PEAK_TARGET_DB - 20 * Math.log10(peakAfter);
  for (let attempt = 0; attempt < 4; attempt++) {
    const start = (onset / SR).toFixed(6);
    const fadeIn = 0.0012;
    const chain = `atrim=start=${start}:duration=${spec.dur},asetpts=PTS-STARTPTS` +
      `,afade=t=in:st=0:d=${fadeIn}:curve=cub` +
      (spec.fadeOut > 0 ? `,afade=t=out:st=${(spec.dur - spec.fadeOut).toFixed(6)}:d=${spec.fadeOut}` : '') +
      `,volume=${gainDb.toFixed(2)}dB`;
    await ffmpeg(['-i', raw, '-af', chain, '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_s16le', '-map_metadata', '-1', out], path.basename(out));
    const measured = await measurePeakDb(out, tmpDir, path.basename(out));
    if (measured <= PEAK_MAX_DB && measured >= PEAK_TARGET_DB - 0.15) break;
    gainDb += PEAK_TARGET_DB - measured;
  }
}

async function finalizeLoop(raw, out, tmpDir) {
  const x = await decodeF32(raw, tmpDir, path.basename(out) + '_raw');
  let peak = 0;
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  if (peak <= 0) throw new Error(`silent raw for ${out}`);
  let gainDb = PEAK_TARGET_DB - 20 * Math.log10(peak);
  for (let attempt = 0; attempt < 4; attempt++) {
    await ffmpeg(['-i', raw, '-af', `volume=${gainDb.toFixed(2)}dB`, '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_s16le', '-map_metadata', '-1', out], path.basename(out));
    const measured = await measurePeakDb(out, tmpDir, path.basename(out));
    if (measured <= PEAK_MAX_DB && measured >= PEAK_TARGET_DB - 0.15) break;
    gainDb += PEAK_TARGET_DB - measured;
  }
}

async function buildDesign(id, outDir, tmpDir) {
  const spec = DESIGNS[id];
  if (!spec) throw new Error(`unknown design ${id}`);
  const out = path.join(outDir, `${id}.wav`);
  const raw = path.join(tmpDir, `${id}.raw.wav`);
  await ffmpeg(spec.args(raw), `raw ${id}`);
  if (spec.loop) await finalizeLoop(raw, out, tmpDir);
  else await finalizeOneShot(raw, out, spec, tmpDir);
  fs.rmSync(raw, { force: true });
  return out;
}

async function renderPreviews(files) {
  fs.mkdirSync(WIP, { recursive: true });
  await mapLimit(files, 8, async (f) => {
    const base = path.basename(f, '.wav');
    await ffmpeg(['-i', f, '-filter_complex', 'showwavespic=s=1200x220:colors=#d8d8d8', '-frames:v', '1', path.join(WIP, base + '_wave.png')], `wave ${base}`);
    await ffmpeg(['-i', f, '-lavfi', 'showspectrumpic=s=1200x360:legend=0:scale=log', '-frames:v', '1', path.join(WIP, base + '_spec.png')], `spec ${base}`);
  });
}

function wavFrames(wavPath) {
  const buf = fs.readFileSync(wavPath);
  // PCM16 RIFF: find the data chunk size.
  let off = 12;
  while (off + 8 <= buf.length) {
    const id = buf.toString('ascii', off, off + 4);
    const size = buf.readUInt32LE(off + 4);
    if (id === 'data') return size / 2;
    off += 8 + size + (size % 2);
  }
  throw new Error(`no data chunk in ${wavPath}`);
}

async function main() {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skein-sfx-'));
  const designDir = path.join(tmpDir, 'designs');
  const wanted = new Set();
  for (const [, id] of WIRED) wanted.add(id);
  for (const ids of Object.values(REVIEW_GROUPS)) for (const id of ids) wanted.add(id);
  const outputs = [];
  if (!VERIFY_ONLY) {
    fs.mkdirSync(PACK, { recursive: true });
    fs.mkdirSync(REVIEW, { recursive: true });
    fs.mkdirSync(designDir, { recursive: true });
    const ids = [...wanted];
    await mapLimit(ids, 8, (id) => buildDesign(id, designDir, tmpDir));
    for (const [file, id] of WIRED) {
      const dst = path.join(PACK, file);
      fs.copyFileSync(path.join(designDir, `${id}.wav`), dst);
      outputs.push(dst);
    }
    for (const [group, ids3] of Object.entries(REVIEW_GROUPS)) {
      ['A', 'B', 'C'].forEach((letter, i) => {
        const dst = path.join(REVIEW, `${group}_${letter}.wav`);
        fs.copyFileSync(path.join(designDir, `${ids3[i]}.wav`), dst);
        outputs.push(dst);
      });
    }
  } else {
    for (const [file] of WIRED) outputs.push(path.join(PACK, file));
    for (const group of Object.keys(REVIEW_GROUPS)) for (const letter of ['A', 'B', 'C']) outputs.push(path.join(REVIEW, `${group}_${letter}.wav`));
  }

  const rows = await mapLimit(outputs, 8, async (f) => {
    const m = await measureFile(f, tmpDir, path.basename(f, '.wav'));
    const base = path.basename(f);
    const isLoop = LOOP_FILES.has(base) || /loop_[ABC]\.wav$/.test(base);
    return { file: path.relative(ROOT, f), base, isLoop, m, frames: wavFrames(f) };
  });
  fs.rmSync(tmpDir, { recursive: true, force: true });
  rows.sort((a, b) => (a.file < b.file ? -1 : a.file > b.file ? 1 : 0));

  console.log('\nSkein SFX bank (16-bit 44.1 kHz mono WAV)');
  console.log('file | dur s | peak dBFS | rms dBFS | LUFS | onset ms | centroid Hz | edge dBFS | seam-ratio');
  for (const r of rows) {
    const m = r.m;
    const edge = Number.isFinite(m.edgeDb) ? m.edgeDb.toFixed(1) : '-inf';
    console.log([
      r.file,
      (r.frames / SR).toFixed(3),
      m.peakDb.toFixed(2),
      Number.isFinite(m.rmsDb) ? m.rmsDb.toFixed(1) : 'n/a',
      Number.isFinite(m.lufs) && m.lufs > -69.9 ? m.lufs.toFixed(1) : 'n/a',
      r.isLoop ? 'loop' : m.onsetMs.toFixed(1),
      Number.isFinite(m.centroid) ? m.centroid.toFixed(0) : 'n/a',
      edge,
      r.isLoop ? `${m.seam.toFixed(2)} (pct ${m.seamPct.toFixed(1)}%, d=${(20 * Math.log10(Math.max(1e-9, m.seamDelta / m.peakLin))).toFixed(1)} dB rel peak)` : '',
    ].join(' | '));
  }
  if (PREVIEWS) await renderPreviews(outputs);
}

main().catch((e) => {
  console.error(e.message || String(e));
  process.exit(1);
});
