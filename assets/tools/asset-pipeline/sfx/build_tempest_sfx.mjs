#!/usr/bin/env node
// Builds the Tempest thunder-god SFX bank (tempest_*.wav) for Iron Aether Swarm.
//
// Every sound is produced by ffmpeg (lavfi synthesis + filters) and the two CC-BY-3.0 thunder recordings only;
// no pack WAV is read as an input. All ffmpeg runs go through the machine-wide gdq queue:
//   gdq exec cpu -- ffmpeg ...
// Output: 16-bit 44.1 kHz mono PCM WAV, peak placed at -1.5 dBFS, trimmed to the onset (first 1 ms window
// above -40 dB relative to peak), short fade-out; tempest_odin_loop.wav is a seamless 6 s loop.
//
// Requirements: ffmpeg + gdq on PATH, Godot's audio pack in aether/assets/packs/audio.
// Usage (from repo root):
//   node assets/tools/asset-pipeline/sfx/build_tempest_sfx.mjs              # build + measure
//   node assets/tools/asset-pipeline/sfx/build_tempest_sfx.mjs --previews  # also write waveform/spectrum PNGs
//   node assets/tools/asset-pipeline/sfx/build_tempest_sfx.mjs --verify    # measure existing files only
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(HERE, '../../../..');
const PACK = path.join(ROOT, 'aether/assets/packs/audio');
const REVIEW = path.join(ROOT, 'build/review/tempest/audio');
const WIP = path.join(ROOT, 'build/review/tempest/wip/audio');
const LIB = '/home/main/.local/share/assethub/library/aether-game';
const SRC1 = path.join(LIB, 'opengameart-thunder-j5hnyc5k/thunderclap_0.ogg');
const SRC2 = path.join(LIB, 'opengameart-thunder-very-close-rain-01-rr8a44kx/Thunder, Very Close, Rain, 01.wav');
const SR = 44100;
const PEAK_DB = -1.5;
const ONSET_REL_DB = -40;
const FLAGS = new Set(process.argv.slice(2));
const PREVIEWS = FLAGS.has('--previews');
const VERIFY_ONLY = FLAGS.has('--verify');

const ENV = { ...process.env, GDQ_PROJECT: 'aether-game', GDQ_CLASS: 'cpu', GDQ_TEAM: 'tempest', GDQ_ROLE: 'worker' };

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

const lavfi = (expr, dur) => ['-f', 'lavfi', '-t', String(dur), '-i', expr];
const noise = (color, seed, dur, amp = 0.8) => lavfi(`anoisesrc=color=${color}:seed=${seed}:amplitude=${amp}:sample_rate=${SR}:duration=${dur}`, dur);
const evalSrc = (expr, dur) => lavfi(`aevalsrc=exprs='${expr}':s=${SR}:d=${dur}`, dur);
// Inharmonic decaying partials, each a slightly detuned pair so metal clangs instead of ringing like a bell.
function partials(base, ratios, decays, amps, beat = 0.004) {
  return ratios.map((r, i) => {
    const f = (base * r).toFixed(2);
    const g = (base * r * (1 + beat)).toFixed(2);
    return `${amps[i]}*(sin(2*PI*${f}*t)+0.7*sin(2*PI*${g}*t+0.8))*exp(-${decays[i]}*t)`;
  }).join('+');
}

/** Decode a WAV to mono f32 samples through ffmpeg (for onset / peak / seam maths). */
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
  const win = 44; // 1 ms
  for (let i = 0; i < x.length; i += win) {
    let hit = false;
    for (let j = i; j < Math.min(x.length, i + win); j++) {
      if (Math.abs(x[j]) >= th) {
        hit = true;
        break;
      }
    }
    if (hit) return { peak, onset: i };
  }
  return { peak, onset: 0 };
}

async function measureFile(wavPath, tmpDir, tag) {
  const res = await ffmpeg(['-nostats', '-i', wavPath, '-af', 'astats=metadata=0', '-f', 'null', '-'], `astats ${tag}`, 'info');
  const peakMatch = res.stderr.match(/Peak level dB:\s*(-?[\d.]+)/);
  // astats prints per-channel then overall; take the overall (last) Peak level dB.
  const allPeak = [...res.stderr.matchAll(/Peak level dB:\s*(-?[\d.]+)/g)];
  const peakDb = allPeak.length ? parseFloat(allPeak[allPeak.length - 1][1]) : NaN;
  const lufsRes = await ffmpeg(['-nostats', '-i', wavPath, '-af', 'ebur128=peak=true', '-f', 'null', '-'], `lufs ${tag}`, 'info');
  const lufsAll = [...lufsRes.stderr.matchAll(/I:\s*(-?[\d.]+)\s*LUFS/g)];
  const lufs = lufsAll.length ? parseFloat(lufsAll[lufsAll.length - 1][1]) : NaN;
  const samples = await decodeF32(wavPath, tmpDir, tag + '_m');
  const frames = samples.length;
  const { onset } = findOnset(samples);
  let seam = NaN;
  if (frames > 2) {
    let sum = 0;
    for (let i = 1; i < Math.min(frames, 64); i++) sum += Math.abs(samples[i] - samples[i - 1]);
    seam = Math.abs(samples[0] - samples[frames - 1]) / Math.max(1e-6, sum / Math.min(frames - 1, 63));
  }
  return {
    dur: frames / SR,
    peakDb,
    lufs,
    onsetMs: (onset / SR) * 1000,
    seam,
    peakMatch: peakMatch ? parseFloat(peakMatch[1]) : NaN,
  };
}

// ---------------------------------------------------------------------------
// Filter graph fragments
// ---------------------------------------------------------------------------
const MONO = 'aformat=channel_layouts=mono';
// Sub-sweep expressions: f(t) = f0 + df * exp(-k t), integrated phase.
const sweep = (f0, df, k) => `sin(2*PI*(${f0}*t+${(df / k).toFixed(4)}*(1-exp(-${k}*t))))`;

// ---------------------------------------------------------------------------
// Sound bank. Each entry writes a raw float WAV, then finalize() trims/fades/normalises it.
// ---------------------------------------------------------------------------
const SPECS = [
  // --- Thunder cracks (0.8-1.6 s, sharp close cracks) ---------------------
  {
    file: 'tempest_thunder_crack_01.wav', dur: 1.38, fadeOut: 0.40,
    args: (raw) => [
      '-i', SRC2, '-i', SRC1, ...noise('white', 11, 1.8),
      '-filter_complex',
        `[0:a]atrim=start=1.109:duration=0.36,asetpts=PTS-STARTPTS,${MONO},highpass=f=70,equalizer=f=2800:t=q:w=1.4:g=2,afade=t=out:st=0.26:d=0.1,volume=0.95[crack];` +
        `[1:a]atrim=start=0.998:duration=1.8,asetpts=PTS-STARTPTS,${MONO},highpass=f=28,equalizer=f=80:t=q:w=1.1:g=2,volume=volume='min(1,pow(t/0.06,1.5))':eval=frame,volume=0.18[boom];` +
        `[2:a]${MONO},highpass=f=1100,lowpass=f=9000,volume=volume='exp(-48*t)':eval=frame,volume=0.5[snap];` +
        `[crack][boom][snap]amix=inputs=3:normalize=0:duration=longest,atrim=0:1.8[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  {
    file: 'tempest_thunder_crack_02.wav', dur: 1.40, fadeOut: 0.42,
    args: (raw) => [
      '-i', SRC2,
      '-filter_complex', `[0:a]atrim=start=1.505:duration=1.80,asetpts=PTS-STARTPTS,${MONO},highpass=f=80,equalizer=f=100:t=q:w=1.0:g=1.5,equalizer=f=3600:t=q:w=1.5:g=2.5,acompressor=threshold=-10dB:ratio=2:attack=2:release=160:makeup=1.5[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  {
    file: 'tempest_thunder_crack_03.wav', dur: 1.50, fadeOut: 0.45,
    args: (raw) => [
      '-i', SRC1, '-i', SRC2, ...noise('white', 31, 1.9), ...evalSrc(`${sweep(50, 34, 8)}*exp(-5*t)`, 1.2),
      '-filter_complex',
        `[0:a]atrim=start=0.998:duration=1.9,asetpts=PTS-STARTPTS,${MONO},asetrate=44100*1.12,aresample=44100,highpass=f=32,volume=0.75[s1];` +
        `[1:a]atrim=start=1.655:duration=1.9,asetpts=PTS-STARTPTS,${MONO},highpass=f=75,volume=0.9[s2];` +
        `[2:a]${MONO},highpass=f=1200,lowpass=f=8000,volume=volume='exp(-45*t)':eval=frame,volume=0.9[snap];` +
        `[3:a]${MONO},volume=0.75[sub];` +
        `[s1][s2][snap][sub]amix=inputs=4:normalize=0:duration=longest,atrim=0:1.9[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Thunder rumbles (3-5 s low tail, no sharp onset, lowpassed) -------
  {
    file: 'tempest_thunder_rumble_01.wav', dur: 4.00, fadeOut: 0.70,
    args: (raw) => [
      '-i', SRC1,
      '-filter_complex', `[0:a]atrim=start=1.35:duration=5.4,asetpts=PTS-STARTPTS,${MONO},lowpass=f=240,lowpass=f=320,highpass=f=25,volume=volume='min(1,pow(t/0.22,2))':eval=frame[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  {
    file: 'tempest_thunder_rumble_02.wav', dur: 4.20, fadeOut: 0.80,
    args: (raw) => [
      '-i', SRC2, ...evalSrc('sin(2*PI*36*t)', 4.4),
      '-filter_complex',
        `[0:a]atrim=start=7.3:duration=5.2,asetpts=PTS-STARTPTS,${MONO},asetrate=44100*0.85,aresample=44100,lowpass=f=180,lowpass=f=240,highpass=f=24,volume=volume='min(1,pow(t/0.25,2))':eval=frame[s2];` +
        `[1:a]${MONO},volume=volume='min(1,pow(t/0.5,2))*exp(-0.25*t)':eval=frame,volume=0.45[sb];` +
        `[s2][sb]amix=inputs=2:normalize=0:duration=first,atrim=0:4.6[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Electric arcs (0.15-0.35 s snaps for chain hops) ------------------
  {
    file: 'tempest_arc_01.wav', dur: 0.19, fadeOut: 0.04,
    args: (raw) => [
      ...noise('white', 101, 0.35), ...noise('white', 102, 0.35),
      ...evalSrc('sin(2*PI*(3600*t-5200*t*t))*exp(-22*t)+0.35*sin(2*PI*(7200*t-10400*t*t))*exp(-30*t)', 0.35),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=1300,equalizer=f=3500:t=q:w=1.2:g=2,volume=volume='exp(-28*t)*(0.55+0.45*sin(2*PI*73*t)*sin(2*PI*41*t))':eval=frame[n];` +
        `[1:a]${MONO},highpass=f=300,lowpass=f=1600,volume=volume='exp(-35*t)':eval=frame,volume=3.5[m];` +
        `[2:a]${MONO},highpass=f=500,volume=0.8[z];` +
        `[n][m][z]amix=inputs=3:normalize=0:duration=first,atrim=0:0.35[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  {
    file: 'tempest_arc_02.wav', dur: 0.28, fadeOut: 0.05,
    args: (raw) => [
      ...noise('white', 202, 0.45), ...noise('white', 203, 0.45),
      ...evalSrc('sin(2*PI*150*t+4*sin(2*PI*2100*t))*exp(-16*t)*0.6', 0.45),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=900,equalizer=f=2800:t=q:w=1.2:g=2,volume=volume='(exp(-30*t)+if(gte(t,0.075),0.85*exp(-34*(t-0.075)),0))*(0.65+0.35*sin(2*PI*57*t))':eval=frame[n];` +
        `[1:a]${MONO},highpass=f=300,lowpass=f=1500,volume=volume='exp(-35*t)':eval=frame,volume=3.5[m];` +
        `[2:a]${MONO},lowpass=f=4500,volume=0.8[z];` +
        `[n][m][z]amix=inputs=3:normalize=0:duration=first,atrim=0:0.45[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  {
    file: 'tempest_arc_03.wav', dur: 0.22, fadeOut: 0.04,
    args: (raw) => [
      ...noise('white', 303, 0.40), ...noise('white', 304, 0.40), ...noise('white', 305, 0.40),
      ...evalSrc('sin(2*PI*(5400*t-11000*t*t))*exp(-28*t)', 0.40),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=2300,equalizer=f=5200:t=q:w=1.5:g=2,volume=volume='exp(-24*t)*(0.45+0.55*pow(abs(sin(2*PI*93*t)),0.7))':eval=frame,volume=0.7[n1];` +
        `[1:a]${MONO},highpass=f=500,lowpass=f=1800,volume=volume='exp(-55*t)':eval=frame,volume=0.8[n2];` +
        `[2:a]${MONO},highpass=f=250,lowpass=f=1400,volume=volume='exp(-30*t)':eval=frame,volume=2.5[mid];` +
        `[3:a]${MONO},volume=0.35[z];` +
        `[n1][n2][mid][z]amix=inputs=4:normalize=0:duration=first,atrim=0:0.40[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Hammer hits (heavy metal + stone blow, 0.4-0.8 s) -----------------
  {
    file: 'tempest_hammer_hit_01.wav', dur: 0.64, fadeOut: 0.16,
    args: (raw) => [
      ...evalSrc(partials(147, [1, 1.47, 2.09, 2.53, 3.17, 3.83, 4.61, 5.43, 7.2, 8.9, 12.4, 15.7], [4, 5, 6, 7, 9, 11, 12, 14, 17, 20, 22, 25], [0.5, 0.45, 0.4, 0.36, 0.32, 0.27, 0.22, 0.18, 0.14, 0.1, 0.08, 0.06]), 0.85),
      ...evalSrc(`${sweep(46, 42, 16)}*exp(-9*t)`, 0.85),
      ...noise('white', 401, 0.85), ...noise('white', 404, 0.85), ...noise('brown', 405, 0.85),
      ...noise('white', 410, 0.85),
      '-i', SRC1,
      '-filter_complex',
        `[0:a]${MONO},lowpass=f=6500,volume=0.55[metal];` +
        `[1:a]${MONO},volume=0.7[sub];` +
        `[2:a]${MONO},highpass=f=1400,lowpass=f=7500,volume=volume='exp(-50*t)':eval=frame,volume=0.65[tr];` +
        `[3:a]${MONO},highpass=f=300,lowpass=f=1500,volume=volume='exp(-25*t)':eval=frame,volume=0.8[grit];` +
        `[4:a]${MONO},highpass=f=40,lowpass=f=420,volume=volume='exp(-7*t)':eval=frame,volume=0.45[stone];` +
        `[5:a]${MONO},highpass=f=1700,lowpass=f=6500,volume=volume='exp(-16*t)*(0.6+0.4*sin(2*PI*47*t)*sin(2*PI*83*t))':eval=frame,volume=0.55[ring_noise];` +
        `[6:a]atrim=start=1.03:duration=0.9,asetpts=PTS-STARTPTS,${MONO},lowpass=f=220,highpass=f=30,volume=0.25[body];` +
        `[metal][sub][tr][grit][stone][ring_noise][body]amix=inputs=7:normalize=0:duration=longest,atrim=0:0.85,acompressor=threshold=-14dB:ratio=2.5:attack=1:release=90:makeup=2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  {
    file: 'tempest_hammer_hit_02.wav', dur: 0.72, fadeOut: 0.16,
    args: (raw) => [
      ...evalSrc(partials(104, [1, 1.43, 2.17, 2.71, 3.44, 4.12, 5.9, 7.7, 9.4, 12], [6, 8, 10, 12, 15, 18, 20, 23, 26, 29], [0.45, 0.38, 0.3, 0.24, 0.18, 0.13, 0.1, 0.08, 0.06, 0.05]), 0.95),
      ...evalSrc(`${sweep(40, 48, 15)}*exp(-7*t)`, 0.95),
      ...noise('white', 402, 0.95), ...noise('white', 406, 0.95), ...noise('brown', 407, 0.95),
      '-i', SRC1,
      '-filter_complex',
        `[0:a]${MONO},lowpass=f=4200,volume=0.45[metal];` +
        `[1:a]${MONO},volume=0.75[sub];` +
        `[2:a]${MONO},highpass=f=1200,lowpass=f=6000,volume=volume='exp(-60*t)':eval=frame,volume=0.55[tr];` +
        `[3:a]${MONO},highpass=f=250,lowpass=f=1800,volume=volume='exp(-20*t)':eval=frame,volume=0.8[grit];` +
        `[4:a]${MONO},highpass=f=45,lowpass=f=520,volume=volume='exp(-5*t)*(0.7+0.3*sin(2*PI*23*t)*sin(2*PI*37*t))':eval=frame,volume=0.8[stone];` +
        `[5:a]atrim=start=1.35:duration=1.0,asetpts=PTS-STARTPTS,${MONO},lowpass=f=250,highpass=f=28,volume=0.55[body];` +
        `[metal][sub][tr][grit][stone][body]amix=inputs=6:normalize=0:duration=longest,atrim=0:0.95,acompressor=threshold=-14dB:ratio=2.5:attack=1:release=90:makeup=2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  {
    file: 'tempest_hammer_hit_03.wav', dur: 0.78, fadeOut: 0.22,
    args: (raw) => [
      ...evalSrc(partials(165, [1, 1.47, 2.09, 2.53, 3.17, 3.83, 4.61, 5.43, 7.2, 8.9, 12.4, 15.7], [3.5, 4.5, 5.5, 6.5, 8, 10, 11, 13, 15, 18, 21, 24], [0.5, 0.45, 0.4, 0.36, 0.32, 0.27, 0.22, 0.18, 0.14, 0.1, 0.08, 0.06]), 1.0),
      ...evalSrc(`${sweep(38, 50, 14)}*exp(-6*t)`, 1.0),
      ...noise('white', 403, 1.0), ...noise('white', 408, 1.0), ...noise('brown', 409, 1.0),
      ...noise('white', 411, 1.0),
      '-i', SRC1,
      '-filter_complex',
        `[0:a]${MONO},lowpass=f=6500,volume=0.55[metal];` +
        `[1:a]${MONO},volume=0.7[sub];` +
        `[2:a]${MONO},highpass=f=1400,lowpass=f=6500,volume=volume='exp(-50*t)':eval=frame,volume=0.55[tr];` +
        `[3:a]${MONO},highpass=f=300,lowpass=f=1500,volume=volume='exp(-22*t)':eval=frame,volume=0.75[grit];` +
        `[4:a]${MONO},highpass=f=45,lowpass=f=400,volume=volume='exp(-5*t)':eval=frame,volume=0.5[stone];` +
        `[5:a]${MONO},highpass=f=1900,lowpass=f=6000,volume=volume='exp(-8*t)*(0.6+0.4*sin(2*PI*53*t)*sin(2*PI*89*t))':eval=frame,volume=0.45[ring_noise];` +
        `[6:a]atrim=start=1.35:duration=1.1,asetpts=PTS-STARTPTS,${MONO},lowpass=f=230,highpass=f=28,volume=0.45[body];` +
        `[metal][sub][tr][grit][stone][ring_noise][body]amix=inputs=7:normalize=0:duration=longest,atrim=0:0.95,acompressor=threshold=-14dB:ratio=2.5:attack=1:release=110:makeup=2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Hammer whooshes (slow heavy swing) --------------------------------
  {
    file: 'tempest_hammer_whoosh_01.wav', dur: 1.05, fadeOut: 0.18,
    args: (raw) => [
      ...noise('brown', 501, 1.6), ...noise('pink', 502, 1.6), ...noise('pink', 503, 1.6),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=40,lowpass=f=260,volume=volume='if(lt(t,0.55),pow(t/0.55,2.0),exp(-(t-0.55)/0.17))':eval=frame[body];` +
        `[1:a]${MONO},highpass=f=180,lowpass=f=1200,volume=volume='if(lt(t,0.58),pow(t/0.58,2.4),exp(-(t-0.58)/0.15))':eval=frame,volume=0.8[air];` +
        `[2:a]${MONO},highpass=f=350,lowpass=f=2600,tremolo=f=9:d=0.35,volume=volume='if(lt(t,0.6),pow(t/0.6,2.6),exp(-(t-0.6)/0.12))':eval=frame,volume=0.35[edge];` +
        `[body][air][edge]amix=inputs=3:normalize=0:duration=first,atrim=0:1.6[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  {
    file: 'tempest_hammer_whoosh_02.wav', dur: 0.90, fadeOut: 0.12,
    args: (raw) => [
      ...noise('brown', 511, 1.4), ...noise('pink', 512, 1.4), ...evalSrc('sin(2*PI*58*t)', 1.4),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=35,lowpass=f=180,volume=volume='if(lt(t,0.42),pow(t/0.42,2.2),exp(-(t-0.42)/0.14))':eval=frame,volume=0.35[body];` +
        `[1:a]${MONO},highpass=f=140,lowpass=f=800,volume=volume='if(lt(t,0.46),pow(t/0.46,2.4),exp(-(t-0.46)/0.12))':eval=frame,volume=3.0[air];` +
        `[2:a]${MONO},volume=volume='pow(sin(PI*t/0.9),2)':eval=frame,volume=0.15[sub];` +
        `[body][air][sub]amix=inputs=3:normalize=0:duration=first,atrim=0:1.4[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Hammer throw / catch ----------------------------------------------
  {
    file: 'tempest_hammer_throw.wav', dur: 0.55, fadeOut: 0.12,
    args: (raw) => [
      ...noise('pink', 521, 1.0), ...noise('brown', 522, 1.0),
      ...evalSrc('(sin(2*PI*(470*t-280*t*t))+0.6*sin(2*PI*(705*t-420*t*t))+0.35*sin(2*PI*(1120*t-700*t*t)))*(0.65+0.35*sin(2*PI*28*t))*exp(-3.2*t)', 1.0),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=250,lowpass=f=2200,volume=volume='if(lt(t,0.14),pow(t/0.14,1.8),exp(-(t-0.14)/0.12))':eval=frame[air];` +
        `[1:a]${MONO},highpass=f=40,lowpass=f=200,volume=volume='if(lt(t,0.14),pow(t/0.14,1.8),exp(-(t-0.14)/0.12))':eval=frame,volume=0.6[body];` +
        `[2:a]${MONO},volume=0.25[whirr];` +
        `[air][body][whirr]amix=inputs=3:normalize=0:duration=first,atrim=0:1.0[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  {
    file: 'tempest_hammer_catch.wav', dur: 0.42, fadeOut: 0.10,
    args: (raw) => [
      ...evalSrc(partials(320, [1, 1.52, 2.24, 2.87, 3.61, 4.42], [25, 28, 32, 38, 44, 52], [0.5, 0.42, 0.36, 0.3, 0.24, 0.18]), 0.6),
      ...evalSrc(`${sweep(46, 38, 20)}*exp(-12*t)`, 0.6),
      ...noise('white', 531, 0.6), ...noise('brown', 532, 0.6),
      '-i', SRC1,
      '-filter_complex',
        `[0:a]${MONO},highpass=f=300,lowpass=f=7000,volume=0.85[slap];` +
        `[1:a]${MONO},volume=0.2[sub];` +
        `[2:a]${MONO},highpass=f=1000,lowpass=f=6500,volume=volume='exp(-45*t)':eval=frame,volume=2.6[snap];` +
        `[3:a]${MONO},highpass=f=60,lowpass=f=420,volume=volume='exp(-9*t)':eval=frame,volume=0.45[leather];` +
        `[4:a]atrim=start=1.02:duration=0.5,asetpts=PTS-STARTPTS,${MONO},lowpass=f=170,highpass=f=28,volume=0.4[thumb];` +
        `[slap][sub][snap][leather][thumb]amix=inputs=5:normalize=0:duration=longest,atrim=0:0.5[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Stone crumble -------------------------------------------------------
  {
    file: 'tempest_stone_crumble.wav', dur: 1.55, fadeOut: 0.40,
    args: (raw) => [
      ...noise('brown', 541, 2.2), ...noise('pink', 542, 2.2), ...noise('brown', 543, 2.2),
      ...evalSrc(`${sweep(42, 36, 16)}*exp(-6*t)`, 1.7), ...noise('pink', 544, 2.2),
      '-i', SRC1,
      '-filter_complex',
        `[0:a]${MONO},highpass=f=70,lowpass=f=1100,volume=volume='if(lt(t,0.05),t/0.05,1)*exp(-1.55*t)*(0.55+0.45*sin(2*PI*7.3*t)*sin(2*PI*13.1*t))':eval=frame[cr];` +
        `[1:a]${MONO},highpass=f=450,lowpass=f=3200,volume=volume='exp(-1.2*t)*(0.10+0.9*exp(-55*abs(t-0.04))+0.7*exp(-70*abs(t-0.17))+0.65*exp(-80*abs(t-0.29))+0.5*exp(-75*abs(t-0.44))+0.55*exp(-85*abs(t-0.58))+0.45*exp(-80*abs(t-0.74))+0.4*exp(-90*abs(t-0.91))+0.3*exp(-95*abs(t-1.1))+0.25*exp(-100*abs(t-1.3)))':eval=frame,volume=2.2[ticks];` +
        `[2:a]${MONO},highpass=f=45,lowpass=f=450,volume=volume='exp(-7*t)':eval=frame,volume=0.5[thud];` +
        `[3:a]${MONO},volume=0.3[sub];` +
        `[4:a]atrim=start=1.35:duration=1.8,asetpts=PTS-STARTPTS,${MONO},lowpass=f=210,highpass=f=28,volume=volume='min(1,t/0.02)':eval=frame,volume=0.45[body];` +
        `[5:a]${MONO},highpass=f=300,lowpass=f=1800,volume=volume='exp(-1.7*t)*(0.6+0.4*sin(2*PI*11*t)*sin(2*PI*19*t))':eval=frame,volume=0.6[crumble_mid];` +
        `[cr][ticks][thud][sub][body][crumble_mid]amix=inputs=6:normalize=0:duration=longest,atrim=0:2.2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Odin Force charge (0.75 s rising crackle + wind) ------------------
  {
    file: 'tempest_odin_charge.wav', dur: 0.75, fadeOut: 0.02,
    args: (raw) => [
      ...noise('white', 551, 1.2), ...noise('brown', 552, 1.2), ...noise('white', 553, 1.2),
      ...evalSrc('sin(2*PI*(45*t+80*t*t))*(0.05+0.95*pow(t/0.75,1.8))', 1.2),
      ...evalSrc('sin(2*PI*(280*t+900*t*t))*(0.03+0.97*pow(t/0.75,2.4))', 1.2),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=400,lowpass=f=3000,volume=volume='0.06+0.94*pow(t/0.75,2.0)':eval=frame[wind];` +
        `[1:a]${MONO},highpass=f=35,lowpass=f=180,volume=volume='0.06+0.94*pow(t/0.75,2.6)':eval=frame,volume=0.03[low];` +
        `[2:a]${MONO},highpass=f=2300,lowpass=f=9000,volume=volume='0.02+0.98*pow(t/0.75,3.0)*(0.5+0.5*sin(2*PI*49*t)*sin(2*PI*31*t))':eval=frame,volume=1.4[crack];` +
        `[3:a]${MONO},volume=0.45[rise];` +
        `[4:a]${MONO},volume=0.25[whine];` +
        `[wind][low][crack][rise][whine]amix=inputs=5:normalize=0:duration=first,atrim=0:1.2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Odin Force boom (2-3 s deep boom + crack) --------------------------
  {
    file: 'tempest_odin_boom.wav', dur: 2.70, fadeOut: 0.95,
    args: (raw) => [
      '-i', SRC1, '-i', SRC2,
      ...evalSrc(`${sweep(28, 30, 7)}*exp(-1.6*t)`, 3.0),
      ...noise('white', 561, 3.0),
      '-filter_complex',
        `[0:a]atrim=start=1.35:duration=3.6,asetpts=PTS-STARTPTS,${MONO},lowpass=f=150,lowpass=f=200,highpass=f=22,volume=volume='min(1,t/0.22)':eval=frame,volume=0.5[rumble];` +
        `[1:a]atrim=start=1.505:duration=1.6,asetpts=PTS-STARTPTS,${MONO},asetrate=44100*0.9,aresample=44100,highpass=f=50,volume=0.8[crack];` +
        `[2:a]${MONO},volume=0.6[sub];` +
        `[3:a]${MONO},highpass=f=350,lowpass=f=5500,volume=volume='exp(-22*t)':eval=frame,volume=0.45[blast];` +
        `[rumble][crack][sub][blast]amix=inputs=4:normalize=0:duration=longest,atrim=0:3.0[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Helmet on / off -----------------------------------------------------
  {
    file: 'tempest_helmet_on.wav', dur: 0.68, fadeOut: 0.16,
    args: (raw) => [
      ...evalSrc(partials(210, [1, 1.46, 2.11, 2.58, 3.19, 3.77, 4.6, 5.4, 7.3], [7, 9, 11, 14, 17, 20, 22, 25, 28], [0.5, 0.42, 0.36, 0.3, 0.24, 0.18, 0.14, 0.1, 0.08]), 0.95),
      ...evalSrc('(sin(2*PI*540*t)+0.55*sin(2*PI*810*t)+0.3*sin(2*PI*1150*t))*exp(-9*t)', 0.95),
      ...noise('white', 571, 0.95), ...noise('white', 572, 0.95), ...noise('brown', 573, 0.95),
      ...evalSrc(`${sweep(50, 35, 14)}*exp(-11*t)`, 0.95),
      ...evalSrc('sin(2*PI*(170*t-70*t*t))*(0.5+0.5*sin(2*PI*38*t))*exp(-4*t)', 0.95),
      '-i', SRC1,
      '-filter_complex',
        `[0:a]${MONO},lowpass=f=6000,volume=0.6[clunk];` +
        `[1:a]${MONO},lowpass=f=6000,volume=0.3[ring];` +
        `[2:a]${MONO},highpass=f=2200,lowpass=f=9000,volume=volume='if(gte(t,0.06),exp(-9*(t-0.06)),0)':eval=frame,volume=0.4[hiss];` +
        `[3:a]${MONO},highpass=f=800,lowpass=f=6500,volume=volume='exp(-60*t)':eval=frame,volume=0.9[tick];` +
        `[4:a]${MONO},highpass=f=40,lowpass=f=380,volume=volume='exp(-10*t)':eval=frame,volume=0.55[leather];` +
        `[5:a]${MONO},volume=0.75[sub];` +
        `[6:a]${MONO},highpass=f=120,lowpass=f=1800,volume=0.3[servo];` +
        `[7:a]atrim=start=1.03:duration=0.95,asetpts=PTS-STARTPTS,${MONO},lowpass=f=170,highpass=f=28,volume=0.35[body];` +
        `[clunk][ring][hiss][tick][leather][sub][servo][body]amix=inputs=8:normalize=0:duration=longest,atrim=0:0.95,acompressor=threshold=-16dB:ratio=2.5:attack=2:release=120:makeup=2[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  {
    file: 'tempest_helmet_off.wav', dur: 0.58, fadeOut: 0.14,
    args: (raw) => [
      ...evalSrc(partials(240, [1, 1.51, 2.23, 2.86, 3.62, 4.4], [22, 26, 31, 37, 44, 52], [0.5, 0.42, 0.35, 0.29, 0.23, 0.17]), 0.85),
      ...evalSrc('(sin(2*PI*620*t)+0.5*sin(2*PI*930*t))*exp(-12*t)', 0.85),
      ...noise('white', 581, 0.85), ...noise('white', 582, 0.85), ...noise('brown', 583, 0.85),
      ...evalSrc(`${sweep(40, 36, 18)}*exp(-14*t)`, 0.85),
      ...evalSrc('sin(2*PI*(130*t+60*t*t))*(0.5+0.5*sin(2*PI*44*t))*exp(-4*t)', 0.85),
      '-filter_complex',
        `[0:a]${MONO},highpass=f=250,lowpass=f=7000,volume=0.55[tap];` +
        `[1:a]${MONO},lowpass=f=6500,volume=0.25[ring];` +
        `[2:a]${MONO},highpass=f=1600,lowpass=f=8000,volume=volume='0.15+0.85*if(lt(t,0.04),t/0.04,exp(-10*(t-0.04)))':eval=frame,volume=0.4[hiss];` +
        `[3:a]${MONO},highpass=f=1200,lowpass=f=8000,volume=volume='exp(-70*t)':eval=frame,volume=0.7[tick];` +
        `[4:a]${MONO},highpass=f=50,lowpass=f=450,volume=volume='exp(-14*t)':eval=frame,volume=0.3[leather];` +
        `[5:a]${MONO},volume=0.65[sub];` +
        `[6:a]${MONO},highpass=f=120,lowpass=f=2000,volume=0.3[servo];` +
        `[tap][ring][hiss][tick][leather][sub][servo]amix=inputs=7:normalize=0:duration=longest,atrim=0:0.85[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },

  // --- Odin Force loop (6 s seamless low wind drone + slow heartbeat) ----
  {
    file: 'tempest_odin_loop.wav', loop: true, dur: 6.0,
    args: (raw) => {
      const beats = [
        [0.15, 50, 0.9, 18], [0.42, 57, 0.68, 22],
        [1.65, 50, 0.88, 18], [1.92, 57, 0.66, 22],
        [3.15, 50, 0.9, 18], [3.42, 57, 0.68, 22],
        [4.65, 50, 0.88, 18], [4.92, 57, 0.66, 22],
      ];
      const hb = beats.map(([t0, f, a, d]) => `${a}*sin(2*PI*${f}*t)*if(gte(t,${t0}),exp(-${d}*(t-${t0})),0)`).join('+');
      const drone = '(0.35*sin(2*PI*36*t)+0.22*sin(2*PI*42*t)+0.16*sin(2*PI*54*t)+0.10*sin(2*PI*72*t)+0.08*sin(2*PI*108*t))*(0.8+0.2*sin(2*PI*t/6))';
      return [
        ...lavfi(`anoisesrc=color=pink:seed=77:amplitude=0.8:sample_rate=${SR}:duration=7.2`, 7.2),
        ...evalSrc(drone, 6.0),
        ...evalSrc(hb, 6.0),
        '-filter_complex',
          `[0:a]${MONO},lowpass=f=300,highpass=f=28,atrim=start=0:end=7.2,asetpts=PTS-STARTPTS,asplit=3[n0][n1][n2];` +
          `[n0]atrim=start=0:end=1,asetpts=PTS-STARTPTS,afade=t=in:st=0:d=1:curve=qsin[head];` +
          `[n1]atrim=start=6:end=7,asetpts=PTS-STARTPTS,afade=t=out:st=0:d=1:curve=hsin[wrap];` +
          `[n2]atrim=start=1:end=6,asetpts=PTS-STARTPTS[body];` +
          `[head][wrap]amix=inputs=2:normalize=0:duration=first[hw];` +
          `[hw][body]concat=n=2:v=0:a=1,atrim=start=0:end=6,asetpts=PTS-STARTPTS[wind];` +
          `[1:a]${MONO}[drone];` +
          `[2:a]${MONO}[beat];` +
          `[wind][drone][beat]amix=inputs=3:weights='1 0.4 0.95':normalize=0:duration=first,atrim=start=0:end=6,asetpts=PTS-STARTPTS[out]`,
        '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
      ];
    },
  },
];

// Review-only candidates (boom B and C; crack A/B/C and boom A are copies of wired files).
const REVIEW_SPECS = [
  {
    review: 'boom_B.wav', dur: 2.60, fadeOut: 0.90,
    args: (raw) => [
      '-i', SRC2,
      ...evalSrc(`${sweep(24, 28, 6)}*exp(-1.35*t)`, 2.9),
      ...noise('white', 562, 2.9),
      '-filter_complex',
        `[0:a]atrim=start=1.505:duration=1.4,asetpts=PTS-STARTPTS,${MONO},asetrate=44100*0.95,aresample=44100,highpass=f=50,volume=0.75[crack];` +
        `[1:a]${MONO},volume=0.75[sub];` +
        `[2:a]${MONO},highpass=f=450,lowpass=f=5000,volume=volume='exp(-24*t)':eval=frame,volume=0.4[blast];` +
        `[crack][sub][blast]amix=inputs=3:normalize=0:duration=longest,atrim=0:2.9[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
  {
    review: 'boom_C.wav', dur: 3.00, fadeOut: 1.00,
    args: (raw) => [
      '-i', SRC1, '-i', SRC2, ...evalSrc(`${sweep(26, 32, 7)}*exp(-1.15*t)`, 3.3), '-i', SRC2,
      '-filter_complex',
        `[0:a]atrim=start=0.998:duration=1.5,asetpts=PTS-STARTPTS,${MONO},asetrate=44100*0.72,aresample=44100,highpass=f=25,volume=0.6[s1];` +
        `[1:a]atrim=start=6.8:duration=4.2,asetpts=PTS-STARTPTS,${MONO},lowpass=f=130,lowpass=f=180,highpass=f=20,volume=volume='min(1,t/0.4)':eval=frame,volume=0.5[rumble];` +
        `[2:a]${MONO},volume=0.65[sub];` +
        `[3:a]atrim=start=1.505:duration=1.6,asetpts=PTS-STARTPTS,${MONO},asetrate=44100*0.78,aresample=44100,highpass=f=45,volume=0.55[crack];` +
        `[s1][rumble][sub][crack]amix=inputs=4:normalize=0:duration=longest,atrim=0:3.3[out]`,
      '-map', '[out]', '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_f32le', raw,
    ],
  },
];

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
  const gainDb = PEAK_DB - 20 * Math.log10(peakAfter);
  for (let attempt = 0; attempt < 3; attempt++) {
    const start = (onset / SR).toFixed(6);
    const chain = `atrim=start=${start}:duration=${spec.dur},asetpts=PTS-STARTPTS` +
      (spec.fadeOut > 0 ? `,afade=t=out:st=${(spec.dur - spec.fadeOut).toFixed(6)}:d=${spec.fadeOut}` : '') +
      `,volume=${gainDb.toFixed(2)}dB`;
    await ffmpeg(['-i', raw, '-af', chain, '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_s16le', '-map_metadata', '-1', out], path.basename(out));
    const measured = await measurePeakDb(out, tmpDir, path.basename(out));
    if (Math.abs(measured - PEAK_DB) <= 0.12) break;
    gainDb += PEAK_DB - measured;
  }
}

async function finalizeLoop(raw, out, tmpDir) {
  const x = await decodeF32(raw, tmpDir, path.basename(out) + '_raw');
  let peak = 0;
  for (let i = 0; i < x.length; i++) peak = Math.max(peak, Math.abs(x[i]));
  if (peak <= 0) throw new Error(`silent raw for ${out}`);
  let gainDb = PEAK_DB - 20 * Math.log10(peak);
  for (let attempt = 0; attempt < 3; attempt++) {
    await ffmpeg(['-i', raw, '-af', `volume=${gainDb.toFixed(2)}dB`, '-ac', '1', '-ar', String(SR), '-c:a', 'pcm_s16le', '-map_metadata', '-1', out], path.basename(out));
    const measured = await measurePeakDb(out, tmpDir, path.basename(out));
    if (Math.abs(measured - PEAK_DB) <= 0.12) break;
    gainDb += PEAK_DB - measured;
  }
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------
async function buildSpec(spec, outDir, tmpDir) {
  const out = path.join(outDir, spec.file || spec.review);
  const raw = path.join(tmpDir, path.basename(out) + '.raw.wav');
  await ffmpeg(spec.args(raw), `raw ${path.basename(out)}`);
  if (spec.loop) await finalizeLoop(raw, out, tmpDir);
  else await finalizeOneShot(raw, out, spec, tmpDir);
  fs.rmSync(raw, { force: true });
  return out;
}

async function renderPreviews(files) {
  fs.mkdirSync(WIP, { recursive: true });
  await Promise.all(files.map(async (f) => {
    const base = path.basename(f, '.wav');
    await ffmpeg(['-i', f, '-filter_complex', 'showwavespic=s=1200x220:colors=#d8d8d8', '-frames:v', '1', path.join(WIP, base + '_wave.png')], `wave ${base}`);
    await ffmpeg(['-i', f, '-lavfi', 'showspectrumpic=s=1200x360:legend=0:scale=log', '-frames:v', '1', path.join(WIP, base + '_spec.png')], `spec ${base}`);
  }));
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
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'tempest-sfx-'));
  const outputs = [];
  if (!VERIFY_ONLY) {
    fs.mkdirSync(PACK, { recursive: true });
    fs.mkdirSync(REVIEW, { recursive: true });
    await Promise.all(SPECS.map((s) => buildSpec(s, PACK, tmpDir)));
    await Promise.all(REVIEW_SPECS.map((s) => buildSpec(s, REVIEW, tmpDir)));
    // Review candidates: A/B/C crack = the three wired crack variants; boom A = armed boom.
    fs.copyFileSync(path.join(PACK, 'tempest_thunder_crack_01.wav'), path.join(REVIEW, 'crack_A.wav'));
    fs.copyFileSync(path.join(PACK, 'tempest_thunder_crack_02.wav'), path.join(REVIEW, 'crack_B.wav'));
    fs.copyFileSync(path.join(PACK, 'tempest_thunder_crack_03.wav'), path.join(REVIEW, 'crack_C.wav'));
    fs.copyFileSync(path.join(PACK, 'tempest_odin_boom.wav'), path.join(REVIEW, 'boom_A.wav'));
    fs.copyFileSync(path.join(PACK, 'tempest_hammer_hit_01.wav'), path.join(REVIEW, 'hit_A.wav'));
    fs.copyFileSync(path.join(PACK, 'tempest_hammer_hit_02.wav'), path.join(REVIEW, 'hit_B.wav'));
    fs.copyFileSync(path.join(PACK, 'tempest_hammer_hit_03.wav'), path.join(REVIEW, 'hit_C.wav'));
    for (const s of SPECS) outputs.push(path.join(PACK, s.file));
    for (const s of REVIEW_SPECS) outputs.push(path.join(REVIEW, s.review));
  } else {
    for (const s of SPECS) outputs.push(path.join(PACK, s.file));
    for (const s of REVIEW_SPECS) outputs.push(path.join(REVIEW, s.review));
  }
  const all = [...new Set(outputs)];
  const rows = [];
  for (const f of all) {
    const m = await measureFile(f, tmpDir, path.basename(f, '.wav'));
    const isLoop = path.basename(f) === 'tempest_odin_loop.wav';
    rows.push({
      file: path.relative(ROOT, f),
      dur_s: (wavFrames(f) / SR).toFixed(3),
      peak_db: m.peakDb.toFixed(2),
      lufs: Number.isFinite(m.lufs) ? m.lufs.toFixed(1) : 'n/a',
      onset_ms: isLoop ? 'loop' : m.onsetMs.toFixed(1),
      seam: isLoop ? m.seam.toFixed(3) : '',
    });
  }
  fs.rmSync(tmpDir, { recursive: true, force: true });

  console.log('\nTempest SFX bank (16-bit 44.1 kHz mono WAV)');
  console.log('file | dur s | peak dBFS | LUFS | onset ms');
  for (const r of rows) {
    console.log(`${r.file} | ${r.dur_s} | ${r.peak_db} | ${r.lufs} | ${r.onset_ms}${r.seam ? ` | seam-ratio ${r.seam}` : ''}`);
  }
  if (PREVIEWS) await renderPreviews(all);
}

main().catch((e) => {
  console.error(e.message || String(e));
  process.exit(1);
});
