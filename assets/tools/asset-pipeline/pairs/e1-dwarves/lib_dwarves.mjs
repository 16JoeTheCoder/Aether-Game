// lib_dwarves.mjs — Wave 1 dwarf rig warp + skinned GLB writer for Pair E (Dwarves).
//
// The stock Quaternius 65-joint UAL rig is kept joint-for-joint (names, hierarchy, rest ROTATIONS). Only the
// rest POSITIONS are moved through a spatial warp W(p): short legs, compressed torso, broad shoulders,
// slightly bigger head, optional belly / hunch, slightly shorter and thicker arms. Every vertex (base body,
// outfit parts, beards, hair) is re-posed onto that warped rig by lib/bodykit.loadBody(src, rigFile), and every
// bolt-on mesh is authored in the warped space with BodySurface / jointPositions from the same rig. Because the
// warp is a smooth function of position, vertices and joints move together and skinning stays coherent.
//
// Clips are copied from UAL1/UAL2 exactly like lib/skinned.writeCharacter, with one addition: translation
// channels are re-expressed on the dwarf rig (delta scaled by the warp Jacobian at that joint), so hip bob and
// lean stay proportional to the shorter body. Constant translation channels become the new rest translation.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { readGlb, writeGlb, getAccessorRows } from '../../lib/glb.mjs';
import { qFromAxisAngle, qMul } from '../../lib/rig.mjs';
import { cross, dot, mul, norm, sub } from '../../lib/meshkit.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
export const ASSETS = path.resolve(HERE, '..', '..', '..', '..');
export const SRC = path.join(ASSETS, 'fresh untouched assets', '3D Models');
export const UAL1_FILE = path.join(ASSETS, 'fresh untouched assets', 'Character Animations + Rig', 'Universal Animation Library', 'Unreal-Godot', 'UAL1_Standard.glb');
export const UAL2_FILE = path.join(ASSETS, 'fresh untouched assets', 'Character Animations + Rig', 'Universal Animation Library 2', 'Unreal-Godot', 'UAL2_Standard.glb');
export const RIG_FILE = path.join(ASSETS, 'rig-ref', 'humanoid_base.glb');

// ---- small math ------------------------------------------------------------------------------------
const smooth = (a, b, x) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const lerp = (a, b, t) => a + (b - a) * t;
/** Monotone cubic through [[x, y], ...] stations (same scheme as meshkit Surface.sample). */
function curve(stations) {
  const n = stations.length, get = (i, k) => stations[Math.max(0, Math.min(n - 1, i))][k];
  const slope = (i) => { if (i <= 0 || i >= n - 1) return 0; const l = (get(i, 1) - get(i - 1, 1)) / (get(i, 0) - get(i - 1, 0)), r = (get(i + 1, 1) - get(i, 1)) / (get(i + 1, 0) - get(i, 0)); return l * r <= 0 ? 0 : (2 * l * r) / (l + r); };
  return (x) => {
    if (x <= get(0, 0)) return get(0, 1);
    if (x >= get(n - 1, 0)) return get(n - 1, 1) + (x - get(n - 1, 0)) * slope(n - 1);
    let i = 0; while (x > get(i + 1, 0)) i += 1;
    const h = get(i + 1, 0) - get(i, 0), t = (x - get(i, 0)) / h, m0 = slope(i) * h, m1 = slope(i + 1) * h, p0 = get(i, 1), p1 = get(i + 1, 1);
    return (2 * t ** 3 - 3 * t ** 2 + 1) * p0 + (t ** 3 - 2 * t ** 2 + t) * m0 + (-2 * t ** 3 + 3 * t ** 2) * p1 + (t ** 3 - t ** 2) * m1;
  };
}
// quaternion / 3x3 helpers (row-major 3x3 for readability, column-major 4x4 for glTF)
const qToM3 = (q) => { const [x, y, z, w] = q; return [[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]]; };
const m3v = (R, v) => [dot(R[0], v), dot(R[1], v), dot(R[2], v)];
const m3t = (R) => [[R[0][0], R[1][0], R[2][0]], [R[0][1], R[1][1], R[2][1]], [R[0][2], R[1][2], R[2][2]]];
const m3m = (A, B) => A.map((r) => [0, 1, 2].map((c) => r[0] * B[0][c] + r[1] * B[1][c] + r[2] * B[2][c]));
const m4 = (R, t) => [R[0][0], R[1][0], R[2][0], 0, R[0][1], R[1][1], R[2][1], 0, R[0][2], R[1][2], R[2][2], 0, t[0], t[1], t[2], 1]; // column-major
const m4invRt = (R, t) => { // inverse of rigid transform (R^T, -R^T t), column-major
  const T = m3t(R), nt = m3v(T, t).map((v) => -v);
  return m4(T, nt);
};
const m4m = (a, b) => { const o = new Array(16).fill(0); for (let c = 0; c < 4; c += 1) for (let r = 0; r < 4; r += 1) for (let k = 0; k < 4; k += 1) o[c * 4 + r] += a[k * 4 + r] * b[c * 4 + k]; return o; };

// ---- the dwarf warp --------------------------------------------------------------------------------
/**
 * profile: { hip, neck, legY, torsoY, headY,   // vertical proportions (fractions of the 1.80 m UAL body)
 *            sxFoot, sxLeg, sxHip, sxChest, sxShoulder, sxHead,   // width x by station
 *            szLeg, szHip, szChest, szShoulder, szHead,          // depth z by station
 *            armX, armThick, xs, belly, hunch }
 */
export function makeWarp(p) {
  const P = { hip: 0.93, neck: 1.50, xs: 0.21, armThick: 1.16, shoulderY: 1.44, ...p };
  const fy = curve([[0, 0], [P.hip, P.hip * P.legY], [P.neck, P.hip * P.legY + (P.neck - P.hip) * P.torsoY], [1.80, P.hip * P.legY + (P.neck - P.hip) * P.torsoY + (1.80 - P.neck) * P.headY]]);
  const sx = curve([[0, P.sxFoot], [0.45, P.sxLeg], [P.hip, P.sxHip], [1.24, P.sxChest], [P.shoulderY, P.sxShoulder], [1.56, P.sxHead], [1.80, P.sxHead]]);
  const sz = curve([[0, P.szLeg], [P.hip, P.szHip], [1.26, P.szChest], [P.shoulderY, P.szShoulder], [1.56, P.szHead], [1.80, P.szHead]]);
  const ySh = fy(P.shoulderY), sxSh = sx(P.shoulderY), szSh = sz(P.shoulderY);
  const bellyAt = (y) => Math.exp(-(((y - 1.05) / 0.16) ** 2));
  const hunchAt = (y) => smooth(1.12, 1.56, y);
  const warp = (pt) => {
    const [x, y, z] = pt, ax = Math.abs(x), sgn = x < 0 ? -1 : 1;
    const xt = x * sx(y), yt = fy(y);
    const zt = z * sz(y) + (P.belly || 0) * bellyAt(y) * smooth(0.0, 0.12, z) + (P.hunch || 0) * hunchAt(y);
    const w = smooth(P.xs, P.xs + 0.10, ax) * smooth(1.24, 1.34, y) * (1 - smooth(1.60, 1.72, y));
    if (w <= 0) return [xt, yt, zt];
    const xa = sgn * (P.xs * sxSh + Math.max(0, ax - P.xs) * P.armX);
    const ya = ySh + (y - P.shoulderY) * P.armThick;
    const za = z * szSh + (P.hunch || 0) * hunchAt(P.shoulderY);
    return [lerp(xt, xa, w), lerp(yt, ya, w), lerp(zt, za, w)];
  };
  const jac = (pt) => { const e = 1e-3, w0 = warp(pt); return [0, 1, 2].map((k) => { const q = [...pt]; q[k] += e; const w1 = warp(q); return [(w1[0] - w0[0]) / e, (w1[1] - w0[1]) / e, (w1[2] - w0[2]) / e]; }); };
  return { ...P, warp, jac };
}

/** Rewrites the UAL rig with warped joint rest positions and matching inverse bind matrices. */
export function makeDwarfRig(profile, outFile) {
  const warp = makeWarp(profile);
  const { json, bin } = readGlb(RIG_FILE), nodes = json.nodes, skin = json.skins[0];
  const parentOf = new Map();
  nodes.forEach((n, i) => (n.children || []).forEach((c) => parentOf.set(c, i)));
  const local = (n) => ({ R: qToM3(n.rotation || [0, 0, 0, 1]), t: n.translation || [0, 0, 0] });
  const worldOld = new Map(), worldNew = new Map();
  const visit = (i) => {
    const n = nodes[i], { R, t } = local(n), par = parentOf.get(i);
    const pw = par === undefined ? { R: [[1, 0, 0], [0, 1, 0], [0, 0, 1]], t: [0, 0, 0] } : worldOld.get(par);
    const RhttpW = m3m(pw.R, R), tW = m3v(pw.R, t).map((v, k) => v + pw.t[k]);
    worldOld.set(i, { R: RhttpW, t: tW, par });
    const tN = warp.warp(tW), RhttpN = RhttpW;
    worldNew.set(i, { R: RhttpN, t: tN });
    (n.children || []).forEach(visit);
  };
  const sceneRoots = json.scenes[json.scene ?? 0].nodes;
  sceneRoots.forEach(visit);

  const jointSet = new Set(skin.joints);
  const outNodes = [], oldToNew = new Map();
  // only joints are emitted (plus a fresh Armature root), exactly like lib/skinned.writeCharacter
  for (const src of skin.joints) {
    const n = nodes[src], wn = worldNew.get(src), wOld = worldOld.get(src);
    let localT;
    if (jointSet.has(wOld.par)) {
      const pwOld = worldOld.get(wOld.par), pwNew = worldNew.get(wOld.par);
      localT = m3v(m3t(pwOld.R), sub(wn.t, pwNew.t));
    } else localT = wn.t;
    outNodes.push({ name: n.name, translation: localT, ...(n.rotation && { rotation: n.rotation }), ...(n.scale && { scale: n.scale }), _src: src });
  }
  const idx = new Map(outNodes.map((n, i) => [n._src, i]));
  outNodes.forEach((n) => { const kids = (nodes[n._src].children || []).filter((c) => idx.has(c)); if (kids.length) n.children = kids.map((c) => idx.get(c)); });
  // inverse bind matrices from the warped world transforms
  const ibm = [];
  for (const src of skin.joints) {
    const wn = worldNew.get(src), inv = m4invRt(wn.R, wn.t);
    for (const v of inv) ibm.push(v);
  }
  const chunks = [];
  let binLength = 0;
  // single bufferView per accessor keeps this simple
  const out = { asset: { version: '2.0', generator: 'lib_dwarves.makeDwarfRig' }, scene: 0, scenes: [], nodes: [], skins: [], accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }] };
  const addAcc = (typed, type, componentType) => {
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), pad = (4 - (buf.length % 4)) % 4;
    const view = out.bufferViews.push({ buffer: 0, byteOffset: binLength, byteLength: buf.length }) - 1;
    chunks.push(buf, Buffer.alloc(pad)); binLength += buf.length + pad;
    return out.accessors.push({ bufferView: view, componentType, count: typed.length / ({ SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[type]), type }) - 1;
  };
  const ibmAcc = addAcc(new Float32Array(ibm), 'MAT4', 5126);
  for (const n of outNodes) delete n._src;
  out.nodes.push(...outNodes);
  out.skins.push({ name: 'Armature', joints: skin.joints.map((_, i) => i), inverseBindMatrices: ibmAcc, skeleton: 0 });
  out.nodes.push({ name: 'Armature', children: [0] });
  out.scenes.push({ name: 'Armature', nodes: [out.nodes.length - 1] });
  out.buffers[0].byteLength = binLength;
  fs.mkdirSync(path.dirname(outFile), { recursive: true });
  writeGlb(outFile, out, Buffer.concat(chunks));

  // frames needed later by the writer / surface helpers
  const frames = new Map();
  for (const src of skin.joints) {
    const n = nodes[src], w = worldNew.get(src), par = parentOf.get(src);
    frames.set(n.name, { p: w.t, R: w.R, parentR: jointSet.has(par) ? worldOld.get(par).R : [[1, 0, 0], [0, 1, 0], [0, 0, 1]], restLocal: null, oldRestLocal: n.translation || [0, 0, 0] });
  }
  // warped rest local translation per joint (from outNodes)
  outNodes.forEach((n, i) => { frames.get(n.name).restLocal = n.translation; });
  return { file: outFile, warp, frames, profile: warp };
}

export function jointFrames(rig) { return new Map([...rig.frames].map(([k, v]) => [k, v.p])); }

/**
 * Loads a pack part onto the stock UAL rest pose (lib/bodykit.loadBody) and then applies the dwarf warp
 * pointwise to every vertex and normal. Because the dwarf rig's joints sit at W(original joint), the warped
 * mesh and the warped skeleton agree exactly and the original skin weights still hold.
 */
export async function loadWarped(rig, file) {
  const { loadBody } = await import('../../lib/bodykit.mjs');
  const W = rig.warp.warp, e = 1e-3;
  return loadBody(file).map((part) => ({
    name: part.name,
    idx: part.idx,
    verts: part.verts.map((v) => ({
      ...v,
      p: W(v.p),
      n: norm(sub(W([v.p[0] + v.n[0] * e, v.p[1] + v.n[1] * e, v.p[2] + v.n[2] * e]), W(v.p))),
    })),
  }));
}

// ---- skinned writer (clone of lib/skinned.writeCharacter with a custom rig + warped translation tracks) ----
const qConj = (q) => [-q[0], -q[1], -q[2], q[3]];
const quatFromAxes = (x, y, z) => {
  const t = x[0] + y[1] + z[2];
  const q = t > 0 ? [y[2] - z[1], z[0] - x[2], x[1] - y[0], 1 + t]
    : x[0] > y[1] && x[0] > z[2] ? [1 + x[0] - y[1] - z[2], x[1] + y[0], z[0] + x[2], y[2] - z[1]]
      : y[1] > z[2] ? [x[1] + y[0], 1 - x[0] + y[1] - z[2], y[2] + z[1], z[0] - x[2]]
        : [z[0] + x[2], y[2] + z[1], 1 - x[0] - y[1] + z[2], x[1] - y[0]];
  const l = Math.hypot(...q); return q.map((v) => v / l);
};

export function writeDwarfCharacter(file, { name, meshes, sockets = [], clips, rig, roughness = 0.8 }) {
  const chunks = []; let binLength = 0;
  const out = {
    asset: { version: '2.0', generator: 'lib_dwarves.writeDwarfCharacter' }, scene: 0, scenes: [], nodes: [], meshes: [], skins: [], animations: [],
    materials: [{ name: `${name}_VertexColor`, pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: roughness } }],
    accessors: [], bufferViews: [], buffers: [{ byteLength: 0 }],
  };
  const push = (typed, type, componentType, target, minMax) => {
    const comps = { SCALAR: 1, VEC3: 3, VEC4: 4, MAT4: 16 }[type];
    const buf = Buffer.from(typed.buffer, typed.byteOffset, typed.byteLength), pad = (4 - (buf.length % 4)) % 4;
    out.bufferViews.push({ buffer: 0, byteOffset: binLength, byteLength: buf.length, ...(target ? { target } : {}) });
    chunks.push(buf, Buffer.alloc(pad)); binLength += buf.length + pad;
    const acc = { bufferView: out.bufferViews.length - 1, componentType, count: typed.length / comps, type };
    if (minMax) { acc.min = Array(comps).fill(Infinity); acc.max = Array(comps).fill(-Infinity); typed.forEach((v, i) => { acc.min[i % comps] = Math.min(acc.min[i % comps], v); acc.max[i % comps] = Math.max(acc.max[i % comps], v); }); }
    return out.accessors.push(acc) - 1;
  };
  const floats = (rows) => new Float32Array(rows.flat());

  const rigJson = readGlb(rig.file).json, srcSkin = rigJson.skins[0];
  const srcJoints = srcSkin.joints.map((j) => rigJson.nodes[j]);
  const nodeMap = new Map();
  srcJoints.forEach((n, i) => nodeMap.set(i, out.nodes.push({ name: n.name, ...(n.translation && { translation: n.translation }), ...(n.rotation && { rotation: n.rotation }), ...(n.scale && { scale: n.scale }) }) - 1));
  srcJoints.forEach((n, i) => { const kids = (n.children || []).filter((c) => nodeMap.has(c)); if (kids.length) out.nodes[nodeMap.get(i)].children = kids.map((c) => nodeMap.get(c)); });
  const ibm = getAccessorRows(rigJson, readGlb(rig.file).bin, srcSkin.inverseBindMatrices);
  const jointIndex = new Map(srcJoints.map((n, i) => [n.name, i]));
  const bind = new Map(srcJoints.map((n, i) => { const m = ibm[i], R = [[m[0], m[4], m[8]], [m[1], m[5], m[9]], [m[2], m[6], m[10]]]; return [n.name, { R, p: [-(R[0][0] * m[12] + R[1][0] * m[13] + R[2][0] * m[14]), -(R[0][1] * m[12] + R[1][1] * m[13] + R[2][1] * m[14]), -(R[0][2] * m[12] + R[1][2] * m[13] + R[2][2] * m[14])] }]; }));
  out.skins.push({ name: 'Armature', joints: srcJoints.map((_, i) => i), inverseBindMatrices: push(floats(ibm), 'MAT4', 5126), skeleton: 0 });

  const meshNodes = meshes.map(([meshName, model]) => {
    const b = model.bake(jointIndex);
    const attributes = {
      POSITION: push(floats(b.pos), 'VEC3', 5126, 34962, true), NORMAL: push(floats(b.nor), 'VEC3', 5126, 34962), TANGENT: push(floats(b.tan), 'VEC4', 5126, 34962),
      COLOR_0: push(floats(b.col), 'VEC4', 5126, 34962), JOINTS_0: push(new Uint16Array(b.joints.flat()), 'VEC4', 5123, 34962), WEIGHTS_0: push(floats(b.weights), 'VEC4', 5126, 34962),
    };
    out.meshes.push({ name: meshName, primitives: [{ attributes, indices: push(new Uint32Array(b.idx), 'SCALAR', 5125, 34963), material: 0 }] });
    console.log(`  ${meshName.padEnd(28)} ${String(b.idx.length / 3).padStart(6)} tris`);
    return out.nodes.push({ name: meshName, mesh: out.meshes.length - 1, skin: 0 }) - 1;
  });
  // sockets are given in ORIGINAL UAL world space for convenience; warp them to dwarf space
  for (const [socket, bone, pos, dir] of sockets) {
    const b = bind.get(bone), wp = rig.warp.warp(pos), wd = norm(sub(rig.warp.warp([pos[0] + dir[0] * 0.01, pos[1] + dir[1] * 0.01, pos[2] + dir[2] * 0.01]), wp));
    const local = (v) => b.R.map((row) => dot(row, v));
    const z = mul(wd, -1), x = norm(cross(Math.abs(wd[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], z)), y = cross(z, x);
    const id = out.nodes.push({ name: socket, translation: local(sub(wp, b.p)), rotation: quatFromAxes(local(x), local(y), local(z)) }) - 1;
    const parent = out.nodes[out.skins[0].joints[jointIndex.get(bone)]];
    parent.children = [...(parent.children ?? []), id];
  }
  out.nodes.push({ name: 'Armature', children: [nodeMap.get(0), ...meshNodes] });
  out.scenes.push({ name, nodes: [out.nodes.length - 1] });

  const outNode = new Map(out.nodes.map((n, i) => [n.name, i]));
  const libs = { 1: readGlb(UAL1_FILE), 2: readGlb(UAL2_FILE) };
  for (const [clipName, [lib, source]] of Object.entries(clips)) {
    const { json, bin } = libs[lib];
    const src = json.animations.find((a) => a.name === source);
    if (!src) throw new Error(`clip ${source} not found in UAL${lib}`);
    const clip = { name: clipName, samplers: [], channels: [] }, inputs = new Map();
    for (const ch of src.channels) {
      const targetName = json.nodes[ch.target.node].name, s = src.samplers[ch.sampler];
      if (!outNode.has(targetName) || !rig.frames.has(targetName)) continue;
      let rows = getAccessorRows(json, bin, s.output);
      const kind = ch.target.path;
      if (kind === 'scale') { if (rows.every((r) => r.every((v) => Math.abs(v - 1) < 1e-3))) continue; }
      else if (kind === 'translation') {
        const f = rig.frames.get(targetName), rest = f.restLocal, old = f.oldRestLocal;
        const varying = rows.some((r) => Math.hypot(r[0] - rows[0][0], r[1] - rows[0][1], r[2] - rows[0][2]) > 1e-5);
        if (!varying) rows = rows.map(() => [...rest]); // constant: re-express the rest offset on the dwarf rig
        else {
          // delta from the ORIGINAL UAL rest in parent-local -> world -> warp Jacobian at the joint -> back to parent-local, on the NEW rest
          const J = rig.warp.jac(f.p), R = f.parentR, Rt = m3t(R);
          rows = rows.map((r) => { const d = [r[0] - old[0], r[1] - old[1], r[2] - old[2]], dw = m3v(R, d), dj = m3v(J, dw), dl = m3v(Rt, dj); return [rest[0] + dl[0], rest[1] + dl[1], rest[2] + dl[2]]; });
        }
        // authored pose delta: ground-contact lift per clip (the warped leg reach no longer matches
        // the stock clip's pelvis drop; measured with probe_pose.mjs, feet must stay on the ground)
        const lift = rig.clipLift && rig.clipLift[clipName];
        if (lift && targetName === 'pelvis') {
          const tt = getAccessorRows(json, bin, s.input).map((r) => r[0]);
          const Rt = m3t(f.parentR); // world +Y lift expressed in the pelvis' parent-local space
          rows = rows.map((r, i) => { const dl = m3v(Rt, [0, lift(tt[i]), 0]); return [r[0] + dl[0], r[1] + dl[1], r[2] + dl[2]]; });
        }
      } else if (kind === 'rotation' && rig.pose && rig.pose[targetName]) {
        const f = rig.frames.get(targetName), P = quatFromAxes(...f.parentR), Q = qFromAxisAngle(rig.pose[targetName][0], (rig.pose[targetName][1] * Math.PI) / 180);
        const localQ = qMul(qMul(qConj(P), Q), P);
        rows = rows.map((r) => qMul(localQ, r));
      }
      if (!inputs.has(s.input)) inputs.set(s.input, push(floats(getAccessorRows(json, bin, s.input)), 'SCALAR', 5126, undefined, true));
      clip.samplers.push({ input: inputs.get(s.input), output: push(floats(rows), kind === 'rotation' ? 'VEC4' : 'VEC3', 5126), interpolation: s.interpolation ?? 'LINEAR' });
      clip.channels.push({ sampler: clip.samplers.length - 1, target: { node: outNode.get(targetName), path: kind } });
    }
    out.animations.push(clip);
  }
  out.buffers[0].byteLength = binLength;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const bytes = writeGlb(file, out, Buffer.concat(chunks));
  console.log(`wrote ${file}: ${(bytes / 1024).toFixed(0)} KB`);
}
