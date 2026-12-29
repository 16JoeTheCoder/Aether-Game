// probe_pose.mjs — numeric ground-contact audit: evaluate the skinned dwarf at sample times of each
// clip and report min Y (foot dip below ground) + pelvis height. Read-only diagnostic.
//   node assets/tools/asset-pipeline/pairs/e1-dwarves/probe_pose.mjs [look] [clip,...]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGlb, getAccessorRows } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GODOT = path.resolve(HERE, '..', '..', '..', '..', '..', 'aether', 'assets', 'models', 'pairs', 'e1-dwarves');
const look = process.argv[2] || 'dwarf_miner';
const clips = (process.argv[3] || 'idle,cower,walk,mine,carry,cheer,repair,death').split(',');
const { json, bin } = readGlb(path.join(GODOT, look, `${look}_lod0.glb`));
const skin = json.skins[0];
const joints = skin.joints.map((j) => json.nodes[j]);
const ibm = getAccessorRows(json, bin, skin.inverseBindMatrices);
const parentOf = new Map();
json.nodes.forEach((n, i) => (n.children || []).forEach((c) => parentOf.set(c, i)));
const nodeIndex = new Map(json.nodes.map((n, i) => [n, i]));
const ji = new Map(joints.map((n, i) => [nodeIndex.get(n), i]));

const qmul = (a, b) => [a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1], a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0], a[3] * b[2] + a[1] * b[0] - a[0] * b[3] + a[2] * b[1], a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2]];
const qToM3 = (q) => { const [x, y, z, w] = q; return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]; };
const m3v = (R, v) => [R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2], R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2], R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2]];
const m3m = (A, B) => A.map((r) => [0, 1, 2].map((c) => r[0] * B[0][c] + r[1] * B[1][c] + r[2] * B[2][c]));
const qslerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; let bb = b; if (d < 0) { bb = b.map((v) => -v); d = -d; } if (d > 0.9995) { const o = a.map((v, i) => v + (bb[i] - v) * t); const l = Math.hypot(...o); return o.map((v) => v / l); } const th = Math.acos(Math.min(1, d)), s = Math.sin(th); return a.map((v, i) => (v * Math.sin((1 - t) * th) + bb[i] * Math.sin(t * th)) / s); };

function sample(rows, times, t, isQuat) {
  if (t <= times[0]) return rows[0];
  if (t >= times[times.length - 1]) return rows[rows.length - 1];
  let i = 0; while (i + 2 < times.length && times[i + 1] < t) i += 1;
  const u = (t - times[i]) / (times[i + 1] - times[i]);
  if (isQuat) return qslerp(rows[i], rows[i + 1], u);
  return rows[i].map((v, k) => v + (rows[i + 1][k] - v) * u);
}

const prim = json.meshes[0].primitives[0];
const pa0 = json.accessors[prim.attributes.POSITION];
const pdiv = pa0.normalized ? ({ 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[pa0.componentType] || 1) : 1;
const pos = getAccessorRows(json, bin, prim.attributes.POSITION).map((r) => r.map((v) => v / pdiv));
const jts = getAccessorRows(json, bin, prim.attributes.JOINTS_0);
const wa = json.accessors[prim.attributes.WEIGHTS_0];
const wdiv = wa.normalized ? ({ 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[wa.componentType] || 1) : 1;
const wts = getAccessorRows(json, bin, prim.attributes.WEIGHTS_0).map((r) => r.map((v) => v / wdiv));

for (const clipName of clips) {
  const anim = json.animations.find((a) => a.name === clipName);
  if (!anim) { console.log(clipName, 'MISSING'); continue; }
  const tracks = new Map();
  for (const ch of anim.channels) {
    const s = anim.samplers[ch.sampler];
    const times = getAccessorRows(json, bin, s.input).map((r) => r[0]);
    const oa = json.accessors[s.output];
    const div = oa.normalized ? ({ 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[oa.componentType] || 1) : 1;
    const rows = getAccessorRows(json, bin, s.output).map((r) => r.map((v) => v / div));
    const t = tracks.get(ch.target.node) || {};
    t[ch.target.path] = { times, rows };
    tracks.set(ch.target.node, t);
  }
  const dur = Math.max(...[...tracks.values()].flatMap((t) => Object.values(t).map((x) => x.times[x.times.length - 1])));
  const out = [];
  for (const f of [0, 0.15, 0.3, 0.5, 0.7, 0.85, 1]) {
    const t = dur * f;
    const world = new Map();
    const visit = (ni) => {
      if (world.has(ni)) return world.get(ni);
      const n = json.nodes[ni];
      const tr = tracks.get(ni) || {};
      const R = qToM3(tr.rotation ? sample(tr.rotation.rows, tr.rotation.times, t, true) : (n.rotation || [0, 0, 0, 1]));
      const T = tr.translation ? sample(tr.translation.rows, tr.translation.times, t, false) : (n.translation || [0, 0, 0]);
      const par = parentOf.get(ni);
      const pw = par === undefined ? { R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t: [0, 0, 0] } : visit(par);
      const w = { R: m3m(pw.R, R), t: m3v(pw.R, T).map((v, k) => v + pw.t[k]) };
      world.set(ni, w);
      return w;
    };
    for (const j of skin.joints) visit(j);
    // skin matrix = world * IBM
    const skinM = skin.joints.map((j, k) => {
      const w = world.get(j), M = ibm[k];
      const R = [[M[0], M[4], M[8]], [M[1], M[5], M[9]], [M[2], M[6], M[10]]];
      const tp = [M[12], M[13], M[14]];
      const Rw = m3m(w.R, R);
      const tw = m3v(w.R, tp).map((v, i) => v + w.t[i]);
      return { R: Rw, t: tw };
    });
    let minY = Infinity, minX = Infinity;
    for (let i = 0; i < pos.length; i += 1) {
      const p = [0, 0, 0];
      for (let k = 0; k < 4; k += 1) {
        const w = wts[i][k]; if (w <= 0) continue;
        const M = skinM[jts[i][k]];
        const q = m3v(M.R, pos[i]).map((v, c) => v + M.t[c]);
        p[0] += q[0] * w; p[1] += q[1] * w; p[2] += q[2] * w;
      }
      minY = Math.min(minY, p[1]);
    }
    const pel = world.get(skin.joints[[...ji.entries()].find(([n, i]) => json.nodes[n].name === 'pelvis')?.[1]]);
    out.push(`t=${t.toFixed(2)} minY=${minY.toFixed(3)} pelvisY=${pel ? pel.t[1].toFixed(3) : '-'}`);
  }
  console.log(`${look} ${clipName} (dur ${dur.toFixed(2)}): ` + out.join(' | '));
}
