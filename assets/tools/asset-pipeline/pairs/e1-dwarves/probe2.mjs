// probe2.mjs — tri counts per body region / outfit part coverage.
import { loadBody } from '../../lib/bodykit.mjs';
const base = 'fresh untouched assets/3D Models/Universal Base Characters/Base Characters/Godot - UE/';
const G = 'fresh untouched assets/3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/';
const groups = { head: /^(Head|neck)/, hands: /^(hand|index|middle|ring|pinky|thumb)/, arms: /^(upperarm|lowerarm|clavicle)/, torso: /^(spine|pelvis)/, legs: /^(thigh|calf)/, feet: /^(foot|ball)/ };
for (const f of ['Superhero_Male_FullBody.gltf', 'Superhero_Female_FullBody.gltf']) {
  const parts = loadBody(base + f);
  console.log('==', f);
  for (const p of parts) {
    const cnt = {};
    for (let i = 0; i < p.idx.length; i += 3) {
      const b = p.verts[p.idx[i]].bone;
      const g = Object.keys(groups).find((k) => groups[k].test(b)) || 'other';
      cnt[g] = (cnt[g] || 0) + 1;
    }
    console.log(' ', p.name.padEnd(22), p.idx.length / 3, JSON.stringify(cnt));
  }
}
for (const n of ['Male_Peasant_Body', 'Male_Peasant_Arms', 'Male_Peasant_Legs', 'Male_Peasant_Feet', 'Male_Ranger_Body', 'Male_Ranger_Arms', 'Male_Ranger_Legs', 'Male_Ranger_Feet_Boots', 'Male_Ranger_Body_Belts', 'Male_Ranger_Arms_Bracer', 'Male_Ranger_Acc_Pauldron', 'Male_Ranger_Feet_KneePads', 'Male_Ranger_Head_Hood', 'Female_Peasant_Body', 'Female_Peasant_Arms', 'Female_Peasant_Legs', 'Female_Peasant_Feet']) {
  const parts = loadBody(G + `${n}.gltf`), p = parts[0];
  const bones = new Set(); for (const v of p.verts) bones.add(v.bone);
  // count region by dominant bone group of triangles
  const cnt = {};
  for (let i = 0; i < p.idx.length; i += 3) { const b = p.verts[p.idx[i + 1]].bone; const g = Object.keys(groups).find((k) => groups[k].test(b)) || 'other'; cnt[g] = (cnt[g] || 0) + 1; }
  console.log(n.padEnd(26), p.idx.length / 3, JSON.stringify(cnt));
}
// textures: mean colour per outfit part (to know typical palette)
import { readPng } from '../../lib/bodykit.mjs';
import path from 'node:path';
for (const t of ['Peasant', 'Ranger']) {
  for (const f of [`T_${t}_BaseColor.png`]) {
    try { const dir = 'fresh untouched assets/3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Outfits/'; const fn = readPng(path.join(dir, f)); let s = [0, 0, 0]; const N = 16; for (let i = 0; i < N; i += 1) for (let j = 0; j < N; j += 1) { const c = fn(i / N, j / N); s = s.map((v, k) => v + c[k]); } console.log(f, s.map((v) => (v / N / N).toFixed(2)).join(',')); } catch (e) { console.log(f, 'ERR', e.message); }
  }
}
