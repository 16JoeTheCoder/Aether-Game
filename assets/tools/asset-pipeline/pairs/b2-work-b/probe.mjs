import { kitTris } from './lib_megakit.mjs';
const names = process.argv.slice(2);
for (const n of names) {
  const t = kitTris(n);
  const mn=[1e9,1e9,1e9], mx=[-1e9,-1e9,-1e9]; const mats = new Set();
  for (const tr of t) { mats.add(tr.mat); for (const p of tr.p) for (let k=0;k<3;k++){ mn[k]=Math.min(mn[k],p[k]); mx[k]=Math.max(mx[k],p[k]); } }
  console.log(n.padEnd(36), String(t.length).padStart(5), 'min', mn.map(v=>v.toFixed(2)).join(','), 'max', mx.map(v=>v.toFixed(2)).join(','), [...mats].join('|'));
}

