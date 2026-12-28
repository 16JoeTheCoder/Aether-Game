// probe_shards.mjs — skin the dwarf at idle t=0.5 and report which joints carry vertices that sit
// high and lateral (floating-shard diagnostic). Read-only.
//   node assets/tools/asset-pipeline/pairs/e1-dwarves/probe_shards.mjs [look]
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGlb, getAccessorRows } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GODOT = path.resolve(HERE, '..', '..', '..', '..', '..', 'aether', 'assets', 'models', 'pairs', 'e1-dwarves');
const look = process.argv[2] || 'dwarf_miner';
const { json, bin } = readGlb(path.join(GODOT, look, `${look}_lod0.glb`));
const skin = json.skins[0];
const ibm = getAccessorRows(json, bin, skin.inverseBindMatrices);
const parentOf = new Map();
json.nodes.forEach((n, i) => (n.children || []).forEach((c) => parentOf.set(c, i)));
const qToM3 = (q) => { const [x, y, z, w] = q; return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]; };
const m3v = (R, v) => [R[0][0] * v[0] + R[0][1] * v[1] + R[0][2] * v[2], R[1][0] * v[0] + R[1][1] * v[1] + R[1][2] * v[2], R[2][0] * v[0] + R[2][1] * v[1] + R[2][2] * v[2]];
const m3m = (A, B) => A.map((r) => [0, 1, 2].map((c) => r[0] * B[0][c] + r[1] * B[1][c] + r[2] * B[2][c]));
const a = json.animations.find((x) => x.name === 'idle');
const tracks = new Map();
for (const ch of a.channels) {
  const s = a.samplers[ch.sampler];
  const oa = json.accessors[s.output];
  const div = oa.normalized ? ({ 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[oa.componentType] || 1) : 1;
  const t = tracks.get(ch.target.node) || {};
  t[ch.target.path] = { times: getAccessorRows(json, bin, s.input).map((r) => r[0]), rows: getAccessorRows(json, bin, s.output).map((r) => r.map((v) => v / div)) };
  tracks.set(ch.target.node, t);
}
const qslerp = (a, b, t) => { let d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3]; let bb = b; if (d < 0) { bb = b.map((v) => -v); d = -d; } if (d > 0.9995) { const o = a.map((v, i) => v + (bb[i] - v) * t); const l = Math.hypot(...o); return o.map((v) => v / l); } const th = Math.acos(Math.min(1, d)), s = Math.sin(th); return a.map((v, i) => (v * Math.sin((1 - t) * th) + bb[i] * Math.sin(t * th)) / s); };
const sample = (tr, t, isQ = false) => {
  if (!tr) return null;
  const { times, rows } = tr;
  if (t <= times[0]) return rows[0];
  if (t >= times[times.length - 1]) return rows[rows.length - 1];
  let i = 0; while (i + 2 < times.length && times[i + 1] < t) i += 1;
  const u = (t - times[i]) / (times[i + 1] - times[i]);
  return isQ ? qslerp(rows[i], rows[i + 1], u) : rows[i].map((v, k) => v + (rows[i + 1][k] - v) * u);
};
const t = 0.375;
const world = new Map();
const visit = (ni) => {
  if (world.has(ni)) return world.get(ni);
  const n = json.nodes[ni];
  const tr = tracks.get(ni) || {};
  const R = qToM3(sample(tr.rotation, t, true) || (n.rotation || [0, 0, 0, 1]));
  const T = sample(tr.translation, t) || (n.translation || [0, 0, 0]);
  const par = parentOf.get(ni);
  const pw = par === undefined ? { R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t: [0, 0, 0] } : visit(par);
  const w = { R: m3m(pw.R, R), t: m3v(pw.R, T).map((v, k) => v + pw.t[k]) };
  world.set(ni, w);
  return w;
};
skin.joints.forEach(visit);
const skinM = skin.joints.map((j, k) => {
  const w = world.get(j); const M = ibm[k];
  const R = [[M[0], M[4], M[8]], [M[1], M[5], M[9]], [M[2], M[6], M[10]]];
  const tp = [M[12], M[13], M[14]];
  return { R: m3m(w.R, R), t: m3v(w.R, tp).map((v, i) => v + w.t[i]) };
});
const prim = json.meshes[0].primitives[0];
const pos = getAccessorRows(json, bin, prim.attributes.POSITION);
const jt = getAccessorRows(json, bin, prim.attributes.JOINTS_0);
const wa = json.accessors[prim.attributes.WEIGHTS_0];
const wdiv = wa.normalized ? ({ 5120: 127, 5121: 255, 5122: 32767, 5123: 65535 }[wa.componentType] || 1) : 1;
const wt = getAccessorRows(json, bin, prim.attributes.WEIGHTS_0).map((r) => r.map((v) => v / wdiv));
const names = skin.joints.map((j) => json.nodes[j].name);
const groups = {};
for (let i = 0; i < pos.length; i += 1) {
  const p = [0, 0, 0];
  for (let k = 0; k < 4; k += 1) {
    const w = wt[i][k]; if (w <= 0) continue;
    const M = skinM[jt[i][k]];
    const q = m3v(M.R, pos[i]).map((v, c) => v + M.t[c]);
    p[0] += q[0] * w; p[1] += q[1] * w; p[2] += q[2] * w;
  }
  if (p[1] > 1.18 && Math.abs(p[0]) > 0.24 && Math.abs(p[0]) < 0.7) {
    const key = names[jt[i][0]];
    (groups[key] ??= { n: 0, s: [0, 0, 0], y: [9, -9] });
    const o = groups[key]; o.n += 1; o.s = o.s.map((v, k) => v + p[k]);
    o.y[0] = Math.min(o.y[0], p[1]); o.y[1] = Math.max(o.y[1], p[1]);
  }
}
for (const [k, o] of Object.entries(groups).sort((a, b) => b[1].n - a[1].n).slice(0, 8)) console.log(k, 'n', o.n, 'mean', o.s.map((v) => +(v / o.n).toFixed(2)), 'y', o.y.map((v) => +v.toFixed(2)));
