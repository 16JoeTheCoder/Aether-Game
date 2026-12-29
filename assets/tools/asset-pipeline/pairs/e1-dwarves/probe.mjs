// probe.mjs — read-only audit of the dwarf source parts (run from assets/).
import fs from 'node:fs';
import { loadBody } from '../../lib/bodykit.mjs';
import { jointPositions } from '../../lib/skinned.mjs';

const J = jointPositions();
for (const b of ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head', 'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'thigh_l', 'calf_l', 'foot_l', 'ball_l']) console.log(b.padEnd(12), J.get(b).map((v) => v.toFixed(3)).join(', '));
const base = 'fresh untouched assets/3D Models/Universal Base Characters/Base Characters/Godot - UE/';
const bounds = (parts) => { const mn = [9, 9, 9], mx = [-9, -9, -9]; let tris = 0; const bones = new Set(); for (const p of parts) { tris += p.idx.length / 3; for (const v of p.verts) { bones.add(v.bone); for (let k = 0; k < 3; k += 1) { mn[k] = Math.min(mn[k], v.p[k]); mx[k] = Math.max(mx[k], v.p[k]); } } } return { tris, mn, mx, parts: parts.length, bones: [...bones].join(',') }; };
for (const f of ['Superhero_Male_FullBody.gltf', 'Superhero_Female_FullBody.gltf']) {
  const parts = loadBody(base + f), b = bounds(parts);
  console.log(f, 'parts', b.parts, 'tris', b.tris, 'x', b.mn[0].toFixed(2), b.mx[0].toFixed(2), 'y', b.mn[1].toFixed(2), b.mx[1].toFixed(2), 'z', b.mn[2].toFixed(2), b.mx[2].toFixed(2), parts.map((p) => `${p.name}:${p.idx.length / 3}`).join(' '));
}
const g = 'fresh untouched assets/3D Models/Modular Character Outfits - Fantasy/Exports/glTF (Godot-Unreal)/Modular Parts/';
for (const n of ['Male_Peasant_Arms', 'Male_Peasant_Body', 'Male_Peasant_Feet', 'Male_Peasant_Legs', 'Male_Ranger_Body', 'Male_Ranger_Arms', 'Male_Ranger_Legs', 'Male_Ranger_Arms_Bracer', 'Male_Ranger_Acc_Pauldron', 'Male_Ranger_Feet_Boots', 'Male_Ranger_Feet_KneePads', 'Male_Ranger_Body_Belts', 'Male_Ranger_Head_Hood', 'Female_Peasant_Arms', 'Female_Peasant_Body', 'Female_Peasant_Feet', 'Female_Peasant_Legs', 'Female_Ranger_Body', 'Female_Ranger_Arms', 'Female_Ranger_Legs', 'Female_Ranger_Arms_Bracer', 'Female_Ranger_Acc_Pauldrons', 'Female_Ranger_Feet_Boots', 'Female_Ranger_Feet_KneePads', 'Female_Ranger_Body_Belts', 'Female_Ranger_Head_Hood']) {
  try { const b = bounds(loadBody(g + `${n}.gltf`)); console.log(n.padEnd(28), 'parts', b.parts, 'tris', String(b.tris).padStart(5), 'x', b.mn[0].toFixed(2), b.mx[0].toFixed(2), 'y', b.mn[1].toFixed(2), b.mx[1].toFixed(2), 'z', b.mn[2].toFixed(2), b.mx[2].toFixed(2)); } catch (e) { console.log(n, 'ERR', e.message); }
}
const hs = 'fresh untouched assets/3D Models/Universal Base Characters/Hairstyles/Rigged to Head Bone/glTF (Godot -Unreal)/';
for (const n of ['Hair_Beard', 'Hair_Long', 'Hair_Buns', 'Hair_Buzzed', 'Hair_BuzzedFemale', 'Hair_SimpleParted', 'Eyebrows_Regular', 'Eyebrows_Female']) {
  try { const b = bounds(loadBody(hs + `${n}.gltf`)); console.log(n.padEnd(20), 'parts', b.parts, 'tris', String(b.tris).padStart(5), 'x', b.mn[0].toFixed(2), b.mx[0].toFixed(2), 'y', b.mn[1].toFixed(2), b.mx[1].toFixed(2), 'z', b.mn[2].toFixed(2), b.mx[2].toFixed(2), b.bones); } catch (e) { console.log(n, 'ERR', e.message); }
}
// Dwarf Character Dummy FBX audit: strings + sizes
for (const f of ['fresh untouched assets/Character Animations + Rig/Dwarf Character Dummy/Models/DwarfM@Dummy.fbx', 'fresh untouched assets/Character Animations + Rig/Dwarf Basic Motions FREE/Animations/Male/Idles/DwarfM@Idle01.fbx', 'fresh untouched assets/Character Animations + Rig/Dwarf Melee Animations FREE/Animations/Male/Combat/2H/DwarfM@Attack2H01.fbx']) {
  const b = fs.readFileSync(f), s = b.toString('latin1');
  const names = [...new Set((s.match(/[A-Za-z_][A-Za-z0-9_. ]{2,28}/g) || []).filter((x) => /bone|root|pelvis|spine|head|hand|foot|arm|leg|dwarf|mixamo|iglesia|neck|clav|thigh|calf/i.test(x)))].slice(0, 40);
  console.log(f.split('/').slice(-2).join('/'), b.length, 'bytes', 'v', b.readUInt32LE(23), names.join(' | '));
}
