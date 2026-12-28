// lib_wave2.mjs — Pair C Wave 2 helpers: single-state prop emitter (f1/f2 prop conventions) plus
// reusable custom geometry (urns, lanterns, iron gates, slate gable roof, gable blocks, low stone
// walls, dead tree, grass tufts, grave mounds). Re-exports everything from lib_faith.mjs.
import fs from 'node:fs';
import path from 'node:path';
import {
  GATE_MODELS, GODOT_MODELS, LOD, ColourMesh, P, addBox, addBeam, addBlob, addSpike, addDiamond, addLathe, addStone,
  addMesh, addSlabRoof, writeColourGlb, gltfpack, meshBounds, readGlb, faceTones,
  clamp01, smooth, pick, vary, hex, mixc, scalec, hash3, rng, eulerBasis, applyBasis, vadd, vsub, vmul, vlen, vnorm, DEG, setLod1, getLod1,
} from './lib_faith.mjs';
import { mulBasis } from './lib_gate.mjs';

export * from './lib_faith.mjs';
export { mulBasis };

// ─── soot / masonry colour helpers ──────────────────────────────────────────────────────────
/** Darken a colour by proximity to soot epicentres [{point:[x,y,z], r, strength}] (metres from pivot). */
export function sootAt(c, p, list) {
  let out = c;
  for (const s of list ?? []) {
    const d = vlen(vsub(p, s.point));
    const k = (1 - smooth(s.r * 0.25, s.r, d)) * (s.strength ?? 1);
    if (k > 0) out = mixc(out, mixc(P.char, P.soot, 0.55), k * 0.86);
  }
  return out;
}
/** Varied weathered masonry block colour (moss / dark / pale / mid spread). */
export function pickMasonry(rnd, darken = 0, soot = null, p = null) {
  const r0 = rnd(), r1 = rnd();
  let base = r0 < 0.11 ? mixc(P.stoneMoss, P.stone[1], 0.45)
    : r0 < 0.26 ? mixc(P.stoneDark, P.stone[4], 0.4)
      : r0 < 0.44 ? mixc(P.stone[2], P.stoneLight, 0.45)
        : pick(P.stone, r1);
  base = vary(base, rnd, 0.16);
  if (r0 > 0.84) base = mixc(base, mixc(P.soot, P.stoneDark, 0.5), 0.24);
  if (darken > 0) base = mixc(base, P.char, clamp01(darken) * 0.62);
  if (soot && p) base = sootAt(base, p, soot);
  return base;
}
/** Random dark soot block helper for a given point. */
export function mBlock(mesh, rnd, { center, size, bevel = 0.024, rotY = 0, tiltX = 0, tiltZ = 0, darken = 0.05, soot = null, forceColor = null, basis = null }) {
  const c = forceColor ? vary(forceColor, rnd, 0.1) : pickMasonry(rnd, darken, soot, center);
  addStone(mesh, rnd, { center, size, color: c, bevel, rotY, tiltX, tiltZ, basis });
}
/** Extruded gable triangle (cheap far-LOD / back-of-roof fill). zFace = outer face plane, dir = +1 front, -1 back. */
export function addGablePrism(mesh, { zFace, halfW, yTop, ridge, thick = 0.42, color, dir = 1 }) {
  const z0 = zFace, z1 = zFace - dir * thick;
  const c2 = scalec(color, 0.8);
  const f = (x, y, z) => [x, y, z];
  // front/back triangles (both windings so it reads from either side)
  mesh.tri(f(-halfW, yTop, z0), f(halfW, yTop, z0), f(0, ridge, z0), color);
  mesh.tri(f(0, ridge, z0), f(halfW, yTop, z0), f(-halfW, yTop, z0), color);
  mesh.tri(f(-halfW, yTop, z1), f(0, ridge, z1), f(halfW, yTop, z1), c2);
  // sloped rakes
  mesh.quad(f(-halfW, yTop, z0), f(0, ridge, z0), f(0, ridge, z1), f(-halfW, yTop, z1), c2);
  mesh.quad(f(0, ridge, z0), f(halfW, yTop, z0), f(halfW, yTop, z1), f(0, ridge, z1), c2);
}

// ─── single-state prop emitter (f1/f2 style: <id>.tscn, <id>_lod0/1.glb, states.<state>) ───
function tscnProp({ assetId, glbStem, rootName, colliders, lodDistance }) {
  const shapes = colliders.map((c, i) => `[sub_resource type="BoxShape3D" id="BoxShape3D_${i}"]\nsize = Vector3(${c.size.map((v) => +v.toFixed(3)).join(', ')})\n`).join('\n');
  const cols = colliders.map((c, i) => `[node name="Collider${i}" type="CollisionShape3D" parent="StaticBody3D"]\ntransform = Transform3D(1, 0, 0, 0, 1, 0, 0, 0, 1, ${c.center.map((v) => +v.toFixed(3)).join(', ')})\nshape = SubResource("BoxShape3D_${i}")\n`).join('\n');
  return `[gd_scene load_steps=${colliders.length + 3} format=3]

[ext_resource type="PackedScene" path="res://assets/models/pairs/c1-faith-a/${assetId}/${glbStem}_lod0.glb" id="1_lod0"]
[ext_resource type="PackedScene" path="res://assets/models/pairs/c1-faith-a/${assetId}/${glbStem}_lod1.glb" id="2_lod1"]

${shapes}
[node name="${rootName}" type="Node3D"]

[node name="LOD0" parent="." instance=ExtResource("1_lod0")]

[node name="LOD1" parent="." instance=ExtResource("2_lod1")]
visibility_range_begin = ${Number(lodDistance).toFixed(1)}

[node name="StaticBody3D" type="StaticBody3D" parent="."]

${cols}`;
}
/**
 * Build + emit one static single-state asset. Outputs <glbStem>_lod0/1.glb, <sceneStem>.tscn to both
 * the layer-1 and Godot folders and returns the metadata state object.
 */
export function emitSingle({ assetId, state = 'ruined', sceneStem, glbStem, rootName, budget, lodDistance, buildFn, generator }) {
  const outL1 = path.join(GATE_MODELS, assetId);
  const outGodot = path.join(GODOT_MODELS, assetId);
  fs.mkdirSync(outL1, { recursive: true });
  fs.mkdirSync(outGodot, { recursive: true });
  const nowLod = !process.argv.includes('--no-lod');
  setLod1(false); LOD.simple = false;
  const built = buildFn();
  const mesh = built.mesh;
  for (const t of mesh.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
  const b = meshBounds(mesh);
  if (b.min[1] < -0.05) throw new Error(`${assetId}/${state}: geometry below ground (min y ${b.min[1]})`);
  if (mesh.tris.length > budget) console.warn(`  WARNING ${assetId}: ${mesh.tris.length} tris over budget ${budget}`);
  const lod0 = path.join(outGodot, `${glbStem}_lod0.glb`);
  const lod1 = path.join(outGodot, `${glbStem}_lod1.glb`);
  writeColourGlb(lod0, glbStem, [{ name: glbStem, mesh }], { roughness: 0.8, generator });
  fs.copyFileSync(lod0, path.join(outL1, `${glbStem}_lod0.glb`));
  let tris1 = null;
  if (nowLod) {
    setLod1(true); LOD.simple = true;
    const low = buildFn().mesh;
    setLod1(false); LOD.simple = false;
    for (const t of low.tris) for (const p of t.v) if (p[1] < 0) p[1] = 0;
    const raw1 = path.join(outL1, `${glbStem}_lod1_raw.glb`);
    writeColourGlb(raw1, glbStem, [{ name: glbStem, mesh: low }], { roughness: 0.8, generator: `${generator} LOD1` });
    gltfpack(raw1, lod1, 1.0);
    fs.copyFileSync(lod1, path.join(outL1, `${glbStem}_lod1.glb`));
    const j1 = readGlb(lod1).json;
    tris1 = j1.meshes.reduce((s, m) => s + m.primitives.reduce((q, pp) => q + j1.accessors[pp.indices].count / 3, 0), 0);
  }
  const scene = tscnProp({ assetId, glbStem, rootName, colliders: built.colliders, lodDistance });
  fs.writeFileSync(path.join(outGodot, `${sceneStem}.tscn`), scene);
  fs.copyFileSync(path.join(outGodot, `${sceneStem}.tscn`), path.join(outL1, `${sceneStem}.tscn`));
  const r3 = (v) => +v.toFixed(3);
  const st = {
    suffix: glbStem,
    scene: `res://assets/models/pairs/c1-faith-a/${assetId}/${sceneStem}.tscn`,
    glb_lod0: `res://assets/models/pairs/c1-faith-a/${assetId}/${glbStem}_lod0.glb`,
    glb_lod1: `res://assets/models/pairs/c1-faith-a/${assetId}/${glbStem}_lod1.glb`,
    lod1_begin_distance_m: lodDistance,
    triangles_lod0: mesh.tris.length,
    triangles_lod1: tris1,
    bounds_min: b.min.map(r3),
    bounds_max: b.max.map(r3),
    size: b.size.map((v) => +v.toFixed(2)),
    height: +b.max[1].toFixed(2),
    colliders: built.colliders.map((c) => ({ type: 'box', center: c.center, size: c.size })),
  };
  console.log(`${assetId} [${state}] built (budget ${budget}): tris ${st.triangles_lod0}  lod1 ${st.triangles_lod1 ?? '-'}  bounds ${JSON.stringify([st.bounds_min, st.bounds_max])}  colliders ${st.colliders.length}`);
  return st;
}
export function writeMeta(assetId, meta) {
  const text = JSON.stringify(meta, null, 2) + '\n';
  for (const d of [path.join(GODOT_MODELS, assetId), path.join(GATE_MODELS, assetId)]) {
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(path.join(d, `${assetId}.json`), text);
  }
}

// ─── stone urn ──────────────────────────────────────────────────────────────────────────────
const URN_PROF = [[0.22, 0], [0.27, 0.05], [0.15, 0.12], [0.17, 0.18], [0.29, 0.32], [0.33, 0.48], [0.30, 0.62], [0.20, 0.72], [0.16, 0.78], [0.24, 0.84], [0.26, 0.88], [0.06, 0.93]];
const URN_BROKEN = [[0.22, 0], [0.27, 0.05], [0.15, 0.12], [0.17, 0.18], [0.29, 0.32], [0.25, 0.40]];
export function addUrn(mesh, rnd, { x = 0, y = 0, z = 0, s = 1, tilt = [0, 0, 0], darken = 0, broken = false, soot = null, tone = null }) {
  const lod = getLod1();
  const base = tone ? mixc(tone, P.char, clamp01(darken) * 0.6) : mixc(mixc(P.stone[2], P.stoneLight, 0.32), P.char, clamp01(darken) * 0.6);
  const colAt = (ly) => sootAt(vary(base, rnd, 0.06), [x, y + ly * s, z], soot);
  const sub = new ColourMesh();
  const prof = broken ? URN_BROKEN : (lod ? [[0.22, 0], [0.32, 0.42], [0.22, 0.74], [0.26, 0.88]] : URN_PROF);
  addLathe(sub, {
    sides: lod ? 6 : 10, profile: prof,
    colFn: (b, i) => {
      if (b < 0) return scalec(colAt(0), 0.6);
      const t = prof[Math.min(b + 1, prof.length - 1)][1];
      let c = colAt(t);
      if (b >= 4 && !broken) c = mixc(c, P.stoneDark, 0.12);                 // shaded belly band
      if (b === 4) c = mixc(c, P.stoneLight, 0.16);                           // lit shoulder
      if (i % 3 === 0) c = scalec(c, 0.9);
      return c;
    },
  });
  if (!lod) {
    if (broken) {
      // jagged snapped rim shards
      for (const [a, ll] of [[0.4, 0.26], [2.6, 0.2], [4.5, 0.3]]) addSpike(sub, { at: [Math.sin(a) * 0.24, 0.4, Math.cos(a) * 0.24], dir: [Math.sin(a) * 0.5, 1, Math.cos(a) * 0.5], len: ll, r: 0.07, sides: 4, color: colAt(0.5), phase: 0.4 });
    } else {
      // lid finial + two scroll handles
      addLathe(sub, { sides: 8, profile: [[0.055, 0.92], [0.10, 0.98], [0.07, 1.04], [0.02, 1.09]], colFn: (b) => (b === 0 ? colAt(0.95) : mixc(colAt(0.95), P.stoneDark, 0.2)), capTop: true, capBottom: false });
      for (const sx of [-1, 1]) addBox(sub, { center: [sx * 0.335, 0.58, 0], size: [0.075, 0.24, 0.11], bevel: 0.02, color: colAt(0.58), edgeColor: scalec(colAt(0.6), 1.14) });
    }
  }
  const b = mulBasis(eulerBasis(tilt), [[s, 0, 0], [0, s, 0], [0, 0, s]]);
  const fn = (p) => vadd([x, y, z], applyBasis(b, p));
  addMesh(mesh, sub, fn);
}
/** Scattered urn shards: curved wall slices + body chunks lying flat. */
export function addUrnShards(mesh, rnd, { x, z, y = 0.02, s = 1, count = 5, darken = 0.15, spread = 0.55, soot = null }) {
  if (getLod1()) {
    addBox(mesh, { center: [x, 0.07 * s, z], size: [0.55 * s, 0.14 * s, 0.42 * s], bevel: 0, color: mixc(P.stone[2], P.char, 0.4), basis: eulerBasis([0, rnd() * 180, 0]) });
    return;
  }
  const base = mixc(mixc(P.stone[2], P.stoneLight, 0.28), P.char, clamp01(darken) * 0.6);
  for (let i = 0; i < count; i += 1) {
    const a = rnd() * Math.PI * 2, rr = 0.12 + rnd() * spread;
    const px = x + Math.cos(a) * rr, pz = z + Math.sin(a) * rr;
    const c = sootAt(vary(base, rnd, 0.12), [px, y, pz], soot);
    if (i < 2) {
      // curved belly slice
      const arc = [0.3, 0.55, 0.85].map((rr2) => [Math.sin(rr2 * 1.4) * 0.30 * s, 0.02 + rr2 * 0.30 * s, 0]);
      const M = mulBasis(eulerBasis([0, rnd() * 360, 0]), eulerBasis([70 + rnd() * 30, 0, rnd() * 30]));
      const at = (lx, ly, lz) => vadd([px, y, pz], applyBasis(M, [lx, ly, lz]));
      const t = 0.06 * s;
      const th = 0.26 * s;
      const q = arc.map(([ax, ay]) => [at(ax - 0.13 * s, ay, 0), at(ax + 0.13 * s, ay + 0.05 * s, 0), at(ax + 0.13 * s, ay + th, 0), at(ax - 0.13 * s, ay + th - 0.04 * s, 0)]);
      for (let k = 0; k + 1 < q.length; k += 1) for (let e = 0; e < 4; e += 1) {
        const e2 = (e + 1) % 4, f = (P2) => vadd(P2, [0, 0, t]);
        const A = q[k][e], B = q[k][e2], C = q[k + 1][e2], D = q[k + 1][e];
        mesh.quad(A, B, C, D, c);
        mesh.quad(vadd(D, [0, 0, t]), vadd(C, [0, 0, t]), vadd(B, [0, 0, t]), vadd(A, [0, 0, t]), scalec(c, 0.72));
      }
    } else {
      addStone(mesh, rnd, { center: [px, y + 0.05 * s, pz], size: [0.18 * s + rnd() * 0.12, 0.09 * s, 0.16 * s + rnd() * 0.1], color: c, bevel: 0.018, rotY: rnd() * 180, tiltX: (rnd() - 0.5) * 30, tiltZ: (rnd() - 0.5) * 30 });
    }
  }
}

// ─── low stone bollard ──────────────────────────────────────────────────────────────────────
export function addBollard(mesh, rnd, { x, z, h = 0.56, tilt = [0, 0, 0], darken = 0.1, soot = null }) {
  const lod = getLod1();
  if (lod) { addBox(mesh, { center: [x, h / 2, z], size: [0.26, h, 0.26], bevel: 0, color: mixc(P.stone[1], P.char, 0.25), basis: eulerBasis(tilt) }); return; }
  const base = sootAt(mixc(P.stone[2], P.stone[1], 0.4), [x, 0.3, z], soot);
  const c0 = mixc(vary(base, rnd, 0.06), P.char, darken * 0.6);
  const sub = new ColourMesh();
  addLathe(sub, {
    sides: 8, profile: [[0.16, 0], [0.15, 0.06], [0.12, 0.1], [0.11, h - 0.14], [0.15, h - 0.1], [0.14, h - 0.03], [0.08, h + 0.03], [0.02, h + 0.07]],
    colFn: (b) => (b < 0 ? mixc(c0, P.stoneDark, 0.35) : b === 4 ? mixc(c0, P.stoneLight, 0.2) : b === 5 ? scalec(c0, 0.86) : vary(c0, rnd, 0.05)),
  });
  const fn = (p) => vadd([x, 0, z], applyBasis(eulerBasis(tilt), p));
  addMesh(mesh, sub, fn);
}

// ─── iron lantern + pedestal ────────────────────────────────────────────────────────────────
/** Small iron lantern centred at (x,y,z); total ~0.5 m tall at s=1. */
export function addIronLantern(mesh, { x = 0, y = 0, z = 0, s = 1, glow = true, darken = 0, tilt = [0, 0, 0] }) {
  const ic = mixc(P.iron, P.char, clamp01(darken) * 0.5);
  const gl = glow ? mixc(P.glassGlow, P.flameCore, 0.25) : mixc(P.glass, P.soot, 0.55);
  if (getLod1()) {
    addBox(mesh, { center: [x, y, z], size: [0.22 * s, 0.36 * s, 0.22 * s], bevel: 0, color: gl, basis: eulerBasis(tilt) });
    return;
  }
  const sub = new ColourMesh();
  addBox(sub, { center: [0, 0, 0], size: [0.15 * s, 0.22 * s, 0.15 * s], bevel: 0.012 * s, color: gl, edgeColor: mixc(gl, P.goldLight, 0.4) });
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) addBox(sub, { center: [sx * 0.085 * s, 0, sz * 0.085 * s], size: [0.028 * s, 0.25 * s, 0.028 * s], bevel: 0, color: ic });
  addBox(sub, { center: [0, 0.16 * s, 0], size: [0.22 * s, 0.045 * s, 0.22 * s], bevel: 0.012 * s, color: ic, edgeColor: P.ironLight });
  addBox(sub, { center: [0, -0.15 * s, 0], size: [0.2 * s, 0.04 * s, 0.2 * s], bevel: 0.012 * s, color: ic, edgeColor: P.ironLight });
  addSpike(sub, { at: [0, 0.17 * s, 0], dir: [0, 1, 0], len: 0.16 * s, r: 0.13 * s, sides: 4, color: ic, phase: Math.PI / 4 });
  addBox(sub, { center: [0, 0.34 * s, 0], size: [0.05 * s, 0.06 * s, 0.05 * s], bevel: 0, color: ic });
  const fn = (p) => vadd([x, y, z], applyBasis(eulerBasis(tilt), p));
  addMesh(mesh, sub, fn);
}
/** Stone pedestal + iron bracket + lantern. fallen=true -> broken stub + lantern on the ground. */
export function addLanternPedestal(mesh, rnd, { x, z, h = 0.95, darken = 0.12, soot = null, fallen = false }) {
  const lod = getLod1();
  const base = mixc(mixc(P.stone[2], P.stone[0], 0.45), P.char, darken * 0.6);
  const col = (p) => sootAt(base, p, soot);
  const cB = col([x, 0.12, z]);
  addStone(mesh, rnd, { center: [x, 0.11, z], size: [0.56, 0.22, 0.56], color: cB, bevel: 0.03 });
  if (fallen) {
    // snapped shaft stub + fallen lantern
    addStone(mesh, rnd, { center: [x, 0.42, z], size: [0.4, 0.42, 0.4], color: col([x, 0.42, z]), bevel: 0.03, tiltZ: 4 });
    addStone(mesh, rnd, { center: [x + 0.07, 0.68, z + 0.02], size: [0.34, 0.18, 0.34], color: mixc(col([x, 0.7, z]), P.char, 0.35), bevel: 0.03, tiltX: 12, tiltZ: 18 });
    if (!lod) {
      addIronLantern(mesh, { x: x + 0.62, y: 0.2, z: z + 0.35, s: 1, glow: false, darken: 0.4, tilt: [84, 30, 0] });
      addBeam(mesh, { from: [x + 0.25, 0.1, z + 0.12], to: [x + 0.55, 0.16, z + 0.32], width: 0.05, height: 0.05, bevel: 0.01, color: P.iron });
    } else addBox(mesh, { center: [x + 0.5, 0.14, z + 0.3], size: [0.24, 0.2, 0.24], bevel: 0, color: P.iron });
    return;
  }
  addStone(mesh, rnd, { center: [x, 0.28 + (h - 0.32) / 2, z], size: [0.38, h - 0.32, 0.38], color: col([x, 0.5, z]), bevel: 0.03 });
  addStone(mesh, rnd, { center: [x, h - 0.02, z], size: [0.56, 0.14, 0.56], color: mixc(col([x, h, z]), P.stoneLight, 0.2), bevel: 0.03 });
  if (lod) return;
  // iron bracket arm + hanging lantern
  addBeam(mesh, { from: [x, h + 0.3, z], to: [x, h + 0.3, z + 0.42], width: 0.055, height: 0.055, bevel: 0.012, color: P.iron });
  addBeam(mesh, { from: [x, h + 0.05, z], to: [x, h + 0.3, z + 0.12], width: 0.045, height: 0.045, bevel: 0.01, color: P.iron });
  addBox(mesh, { center: [x, h + 0.42, z], size: [0.09, 0.34, 0.09], bevel: 0.018, color: mixc(P.stone[2], P.stoneDark, 0.4), edgeColor: P.stoneLight });
  addBox(mesh, { center: [x, h + 0.62, z], size: [0.16, 0.07, 0.16], bevel: 0.018, color: P.stoneLight });
  addBeam(mesh, { from: [x, h + 0.22, z + 0.36], to: [x, h + 0.12, z + 0.42], width: 0.025, height: 0.025, bevel: 0.005, color: P.iron });
  addIronLantern(mesh, { x, y: h - 0.03, z: z + 0.42, s: 0.95, glow: true, darken: darken * 0.5 });
}

// ─── iron gate leaf ─────────────────────────────────────────────────────────────────────────
/**
 * Wrought-iron gate leaf hinged at `hinge` [x,y,z], extending along local +X (width w, bars up to
 * height h). yaw rotates around Y at the hinge (0 = leaf along +X in the wall plane; +90 swings
 * toward +Z). bent>0 warps bars / drops the top rail for damaged states.
 */
export function addGateLeaf(mesh, rnd, { hinge, w = 0.78, h = 2.28, yaw = 0, tilt = [0, 0, 0], bent = 0, s = 1, soot = null, col = null, broken = false }) {
  const ic = col ?? mixc(mixc(P.iron, P.ironLight, 0.45), P.char, 0.1);
  const M = mulBasis(eulerBasis([0, yaw, 0]), eulerBasis(tilt));
  const at = (lx, ly, lz) => vadd(hinge, applyBasis(M, [lx * s, ly * s, lz * s]));
  if (getLod1()) {
    const c = at(w / 2, h / 2, 0);
    addBox(mesh, { center: c, size: [w, h, 0.07], bevel: 0, color: sootAt(ic, c, soot), basis: M });
    return;
  }
  const barC = (p) => sootAt(vary(ic, rnd, 0.08), p, soot);
  const mkBox = (from, to, sizeW, sizeH, color) => addBeam(mesh, { from, to, width: sizeW, height: sizeH, bevel: 0.012, color, edgeColor: mixc(color, P.ironLight, 0.45) });
  // stile + bottom / mid / top rails
  mkBox(at(0.03, 0.05, 0), at(0.03, h - 0.05, 0), 0.075, 0.075, barC(at(0, 1, 0)));
  const railTilt = bent > 0 ? (rnd() - 0.5) * 0.35 * bent : 0;
  for (const [ry, thick] of [[0.16, 0.055], [h * 0.48, 0.05], [h - 0.14, 0.065]]) {
    const drop = ry > h * 0.9 ? -railTilt * 0.5 : 0;
    mkBox(at(0.04, ry, 0), at(w - 0.04, ry + drop, (ry === h * 0.48 ? (rnd() - 0.5) * 0.05 * bent : 0)), thick, thick, barC(at(0, ry, 0)));
  }
  // vertical bars with spear tips (bent warps the tops of a few bars)
  const nBars = 5;
  for (let i = 0; i < nBars; i += 1) {
    const bx = 0.10 + (i / (nBars - 1)) * (w - 0.2);
    const bend = bent > 0 && i % 2 === 0 ? (rnd() - 0.5) * 0.55 * bent : 0;
    const top = at(bx + bend * 0.16, h - 0.02 - Math.abs(bend) * 0.35, bend * 0.2);
    const baseP = at(bx, 0.06, 0);
    mkBox(baseP, top, 0.042, 0.042, barC(top));
    addSpike(mesh, { at: top, dir: vsub(top, baseP), len: 0.15 * s, r: 0.055 * s, sides: 4, color: barC(top), phase: Math.PI / 4 });
  }
  // decorative scroll ring on the mid band
  if (!broken) for (const rx of [w * 0.5]) {
    const p = at(rx, h * 0.76, 0);
    for (let k = 0; k < 6; k += 1) {
      const a0 = (k / 6) * Math.PI * 2, a1 = ((k + 1) / 6) * Math.PI * 2;
      const q0 = at(rx + Math.cos(a0) * 0.085, h * 0.76 + Math.sin(a0) * 0.085, 0);
      const q1 = at(rx + Math.cos(a1) * 0.085, h * 0.76 + Math.sin(a1) * 0.085, 0);
      if (k < 2) mkBox(q0, q1, 0.026, 0.026, barC(p));
      else { // cheap flat bars with bevel 0 for the rest of the ring
        addBeam(mesh, { from: q0, to: q1, width: 0.024, height: 0.024, bevel: 0, color: barC(p) });
      }
    }
  }
}

// ─── slate gable roof (ridge along Z, slopes descend toward ±X) ─────────────────────────────
/**
 * Deep blue-grey slate gable roof. Returns { run, eaveY, angDeg, slopeY(x) }.
 * hole = { x, z, rx, rz } (ellipsoid footprint in plan on the right slope, ragged skipped tiles).
 * soot = [{point,r,strength}] or a number; skipRidge = (z)=>bool.
 */
export function addSlateGableRoof(mesh, rnd, { halfW, halfD, wallTop, ridge, ovx = 0.28, ovzF = 0.4, ovzB = 0.32, tileRows = 5, tileCols = 10, hole = null, soot = null, skipRidge = null, overhangSides = true }) {
  const run = halfW + ovx;
  const eaveY = wallTop - 0.28;
  const drop = ridge - eaveY;
  const slopeLen = Math.hypot(run, drop);
  const angDeg = Math.atan2(drop, run) / DEG;
  const z0 = -halfD - ovzB, z1 = halfD + ovzF;
  const tileL = (z1 - z0) / tileCols;
  const sootCol = (c, p) => {
    if (typeof soot === 'number' && soot > 0) return mixc(c, P.soot, soot * (0.25 + 0.55 * hash3(p[0] * 2.1, p[1] * 3.1, p[2] * 2.3)));
    if (Array.isArray(soot)) return sootAt(c, p, soot);
    return c;
  };
  if (getLod1()) {
    addSlabRoof(mesh, { yRidge: ridge + 0.07, yEave: eaveY, xEave: run, z0, z1, col: P.slate, colDark: P.slateDark });
    if (hole) {
      const hx = Math.sign(hole.x || 1) * Math.abs(hole.x);
      const hy = ridge + 0.07 - (Math.abs(hx) / run) * drop + 0.08;
      addBox(mesh, { center: [hx, hy, hole.z], size: [Math.min(run, hole.rx * 2.1), 0.06, hole.rz * 2.1], bevel: 0, color: mixc(P.soot, P.char, 0.35), basis: eulerBasis([0, 0, Math.sign(hx) * angDeg]) });
    }
    return { run, eaveY, angDeg, slopeY: (x) => ridge - (Math.abs(x) / run) * drop };
  }
  const inHole = (x, y, z) => {
    if (!hole) return false;
    const n = (hash3(x * 2.3 + y * 1.1, z * 2.7, 4.1) - 0.5) * 0.5;
    const dx = (x - hole.x) / hole.rx, dz = (z - hole.z) / hole.rz;
    return Math.sqrt(dx * dx + dz * dz) + n < 1.0;
  };
  for (const sx of [-1, 1]) {
    const basis = eulerBasis([0, 0, sx * angDeg]);
    for (let r = 0; r < tileRows; r += 1) {
      const t = (r + 0.5) / tileRows;
      const cx = sx * t * run;
      const cy = ridge + 0.07 - t * drop;
      const lRow = (slopeLen / tileRows) * 1.17;
      const lift = (r % 2) * 0.03;
      // staggered (brick-bond) courses: odd rows drop one tile and start half a tile along
      const odd = r % 2 === 1;
      const zStart = odd ? z0 + tileL * 0.5 : z0;
      const nCols = odd ? tileCols - 1 : tileCols;
      for (let j = 0; j < nCols; j += 1) {
        const z = zStart + (j + 0.5) * tileL;
        const h = hash3(r * 2.3 + sx * 5.1, j * 1.9 + 0.7, 6.4);
        if (inHole(cx, cy, z)) continue;
        const hp = hash3(Math.abs(cx) * 1.9 + 0.3, cy * 2.1, z * 1.7);
        let c = mixc(P.slateDark, P.slate, 0.34 + 0.55 * h);
        c = mixc(c, P.slateLight, 0.06 + 0.26 * hp);
        if (hash3(j * 2.7 + 1.3, r * 1.7 + sx, 2.9) > 0.9) c = mixc(c, P.slateMoss, 0.52);
        c = sootCol(c, [cx, cy, z]);
        c = scalec(c, 0.88 + 0.2 * hash3(cx * 3.1, z * 3.3, r * 1.3) + (r % 2 ? 0.05 : -0.03));
        const yawJ = (hash3(j * 3.1 + sx, r * 2.7, 9.1) - 0.5) * 1.6;
        addBox(mesh, { center: [cx, cy + lift, z], size: [lRow, 0.062, tileL - 0.034], bevel: 0, color: faceToneRoof(c), basis: eulerBasis([0, yawJ, sx * angDeg]) });
      }
    }
    // eave fascia board
    addBeam(mesh, { from: [sx * run, eaveY - 0.07, z0], to: [sx * run, eaveY - 0.07, z1], width: 0.1, height: 0.16, bevel: 0.02, color: sootCol(mixc(P.timberDark, P.char, 0.15), [sx * run, eaveY, 0]) });
  }
  // ridge caps
  for (let j = 0; j < tileCols; j += 1) {
    const z = z0 + (j + 0.5) * tileL;
    if (skipRidge && skipRidge(z)) continue;
    if (hole && Math.abs(z - hole.z) < hole.rz * 0.55) continue;
    const c = sootCol(vary(j % 2 ? P.slateDark : mixc(P.slate, P.slateDark, 0.3), rnd, 0.08), [0, ridge, z]);
    addBox(mesh, { center: [0, ridge + 0.13, z], size: [0.34, 0.15, tileL + 0.03], bevel: 0.032, color: c, edgeColor: scalec(c, 1.2) });
  }
  // bargeboards on front & back rake
  for (const sz of [-1, 1]) {
    const zB = sz > 0 ? z1 - 0.03 : z0 + 0.03;
    for (const sx of [-1, 1]) {
      const col = sootCol(vary(P.timberDark, rnd, 0.06), [0, ridge, zB]);
      addBeam(mesh, { from: [0, ridge + 0.02, zB], to: [sx * (run + 0.02), eaveY - 0.06, zB], width: 0.095, height: 0.18, bevel: 0.02, color: col });
    }
  }
  return { run, eaveY, angDeg, slopeY: (x) => ridge - (Math.abs(x) / run) * drop };
}
const faceToneRoof = (c) => ({ axis, s }) => (axis === 1 ? scalec(c, s > 0 ? 1.16 : 0.66) : c);

/** Stone gable triangle built of masonry blocks. zFace outer face, dir +1 front / -1 back. */
export function addGableBlocks(mesh, rnd, { zFace, halfW, wallTop, rise, rows = 5, thick = 0.45, dir = 1, darken = 0.05, soot = null, skip = null, blockW = 0.72, seed = 0 }) {
  if (getLod1()) {
    addGablePrism(mesh, { zFace: zFace + dir * 0.01, halfW, yTop: wallTop, ridge: wallTop + rise, thick, color: sootAt(mixc(P.stone[1], P.stone[0], 0.45), [0, wallTop + rise * 0.4, zFace], soot), dir });
    return;
  }
  const rh = rise / rows;
  const zc = zFace - dir * (thick / 2);
  // roof underside line: must stay clear of tiles (0.15 m margin) so gable blocks never poke through
  const roofY = (ax) => wallTop + rise - ((rise + 0.28) / (halfW + 0.28)) * ax - 0.15;
  for (let i = 0; i < rows; i += 1) {
    const yMid = wallTop + (i + 0.5) * rh;
    const hs = Math.max(halfW * (1 - (yMid - wallTop) / rise) - 0.04, 0.12);
    const n = Math.max(1, Math.round((2 * hs) / blockW));
    const bw = (2 * hs) / n;
    for (let k = 0; k < n; k += 1) {
      const x = -hs + (k + 0.5) * bw;
      if (skip && skip(x, yMid, i, k)) continue;
      const yBot = yMid - rh / 2 + 0.018;
      const yTop = Math.min(yMid + rh / 2, roofY(Math.abs(x) + bw / 2));
      if (yTop - yBot < 0.09) continue;
      const center = [x + (rnd() - 0.5) * 0.03, (yBot + yTop) / 2, zc + dir * (rnd() < 0.3 ? 0.02 : 0)];
      const c = pickMasonry(rnd, darken, soot, center);
      addStone(mesh, rnd, { center, size: [bw - 0.045, yTop - yBot - 0.02, thick * (0.94 + rnd() * 0.08)], color: c, bevel: 0.024, rotY: (rnd() - 0.5) * 1.2 });
    }
  }
}

// ─── low stone boundary wall (for graveyard), blocks along X or Z ───────────────────────────
export function addLowStoneWall(mesh, rnd, { x0, z0, x1, z1, h = 0.78, thick = 0.42, darken = 0.28, gap = null, cap = true, blockL = 0.82, soot = null }) {
  const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz) || 1;
  const alongX = Math.abs(dx) >= Math.abs(dz);
  const n = Math.max(2, Math.round(len / blockL));
  const bl = len / n;
  const baseH = cap ? h - 0.1 : h;
  for (let i = 0; i < n; i += 1) {
    const t = (i + 0.5) / n;
    const px = x0 + dx * t, pz = z0 + dz * t;
    if (gap && gap(t, px, pz)) continue;
    const hh = baseH * (0.94 + 0.1 * hash3(px * 1.9, 3.1, pz * 1.9));
    const yC = hh / 2;
    const c = pickMasonry(rnd, darken, soot, [px, yC, pz]);
    if (alongX) addBox(mesh, { center: [px, yC, pz], size: [bl - 0.035, hh - 0.025, thick * (0.92 + rnd() * 0.12)], bevel: 0, color: faceTones(c, 1.1, 0.62), edgeColor: scalec(c, 1.12), basis: eulerBasis([0, (rnd() - 0.5) * 2.2, 0]) });
    else addBox(mesh, { center: [px, yC, pz], size: [thick * (0.92 + rnd() * 0.12), hh - 0.025, bl - 0.035], bevel: 0, color: faceTones(c, 1.1, 0.62), edgeColor: scalec(c, 1.12), basis: eulerBasis([0, (rnd() - 0.5) * 2.2, 0]) });
    if (cap && i % 2 === 0 && hash3(px * 2.3, 1.7, pz * 2.3) > 0.3) {
      const cc = mixc(pickMasonry(rnd, darken * 0.6, soot, [px, h, pz]), P.stoneLight, 0.16);
      const ch = 0.12;
      const cs = thick + 0.09;
      if (alongX) addBox(mesh, { center: [px, baseH + ch / 2 - 0.01, pz + (rnd() - 0.5) * 0.04], size: [bl * 0.94, ch, cs], bevel: 0.024, color: cc, basis: eulerBasis([(rnd() - 0.5) * 4, (rnd() - 0.5) * 3, (rnd() - 0.5) * 3]) });
      else addBox(mesh, { center: [px + (rnd() - 0.5) * 0.04, baseH + ch / 2 - 0.01, pz], size: [cs, ch, bl * 0.94], bevel: 0.024, color: cc, basis: eulerBasis([(rnd() - 0.5) * 4, (rnd() - 0.5) * 3, (rnd() - 0.5) * 3]) });
    }
  }
}

// ─── bare dead tree ─────────────────────────────────────────────────────────────────────────
export function addDeadTree(mesh, rnd, { x = 0, z = 0, h = 4.4, lean = 0.08, darken = 0.25, seed = 1 }) {
  const r = rng(seed * 131 + 7);
  const bark = () => vary(mixc(mixc(mixc(P.timberGrey, P.timberDark, 0.62), P.char, 0.42), P.soot, 0.15 + darken * 0.25), r, 0.1);
  const lod = getLod1();
  const top = [x + lean * h, h, z - lean * h * 0.4];
  const mid = [x + lean * h * 0.35, h * 0.48, z - lean * h * 0.1];
  // buttressed root flare + trunk in 2 tapering segments
  addBeam(mesh, { from: [x, 0, z], to: mid, width: 0.46, height: 0.42, bevel: 0.03, color: bark(), up: [0, 0, 1] });
  addBeam(mesh, { from: mid, to: top, width: 0.28, height: 0.26, bevel: 0.03, color: bark(), up: [0, 0, 1] });
  if (!lod) for (let k = 0; k < 4; k += 1) {
    const a = (k / 4) * Math.PI * 2 + 0.5;
    addSpike(mesh, { at: [x + Math.cos(a) * 0.16, 0.02, z + Math.sin(a) * 0.16], dir: [Math.cos(a) * 0.9, 0.35, Math.sin(a) * 0.9], len: 0.42, r: 0.11, sides: 4, color: bark() });
  }
  // main limbs + forked sub-branches + twigs
  const limbs = lod ? 4 : 5;
  for (let i = 0; i < limbs; i += 1) {
    const tBase = 0.45 + (i / limbs) * 0.5;
    const by = h * tBase;
    const bx = x + lean * by * 0.9, bz = z - lean * by * 0.35;
    const a = (i * 2.4 + 0.4) * 1.0 + r() * 0.5;
    const len = (0.95 + r() * 0.85) * (1.15 - tBase * 0.6);
    const dir = [Math.cos(a) * 0.8, 0.72 + r() * 0.45, Math.sin(a) * 0.8];
    const tip = vadd([bx, by, bz], vmul(vnorm(dir), len));
    addBeam(mesh, { from: [bx, by, bz], to: tip, width: 0.16 - i * 0.012, height: 0.15 - i * 0.012, bevel: 0.02, color: bark() });
    if (!lod) {
      addSpike(mesh, { at: tip, dir: vnorm(dir), len: 0.32 + r() * 0.25, r: 0.045, sides: 4, color: bark() });
      const midL = vadd([bx, by, bz], vmul(vsub(tip, [bx, by, bz]), 0.58));
      const a2 = a + (r() < 0.5 ? 1 : -1) * (0.7 + r() * 0.5);
      const tip2 = vadd(midL, [Math.cos(a2) * 0.6, 0.55 + r() * 0.35, Math.sin(a2) * 0.6]);
      addBeam(mesh, { from: midL, to: tip2, width: 0.075, height: 0.075, bevel: 0.012, color: bark() });
      addSpike(mesh, { at: tip2, dir: vnorm(vsub(tip2, midL)), len: 0.24, r: 0.035, sides: 3, color: bark() });
    }
  }
  // crown tuft of dead twigs
  for (let k = 0; k < (lod ? 2 : 4); k += 1) {
    const a = k * 1.7 + 0.3;
    addSpike(mesh, { at: top, dir: [Math.cos(a) * 0.55, 1, Math.sin(a) * 0.55], len: 0.55 + r() * 0.35, r: 0.05, sides: 3, color: bark() });
  }
}
/** Small tuft of grass blades (4–5 flat spikes). */
export function addGrassTuft(mesh, rnd, { x, z, s = 1, col = null }) {
  const n = getLod1() ? 2 : 4;
  const base = col ?? pick([P.moss, P.mossLight, P.leafDark, P.straw], rnd());
  for (let i = 0; i < n; i += 1) {
    const a = rnd() * Math.PI * 2, d = 0.4 + rnd() * 0.6;
    const c = mixc(vary(base, rnd, 0.16), P.char, 0.12);
    addSpike(mesh, { at: [x + Math.cos(a) * 0.04 * s, 0, z + Math.sin(a) * 0.04 * s], dir: [Math.cos(a) * d, 1, Math.sin(a) * d], len: (0.2 + rnd() * 0.16) * s, r: 0.035 * s, sides: 3, color: c, tipColor: scalec(c, 1.2), cap: false });
  }
}

/** Grave mound: low earth/grass dome with embedded stones (flat-bottomed by y clamp). */
export function addGraveMound(mesh, rnd, { x, z, rx = 0.62, rz = 1.05, h = 0.24, yaw = 0, darken = 0.1 }) {
  const seg = getLod1() ? 5 : 7, rings = getLod1() ? 2 : 3;
  const cA = mixc(P.stoneDark, P.moss, 0.35);
  const cB = mixc(P.stone[1], P.char, 0.35);
  addBlob(mesh, {
    center: [x, 0.0, z], radii: [rx, h, rz], seg, rings, rot: [0, yaw, 0], floor: 0.0,
    colorFn: (p, n) => {
      const k = clamp01(p[1] / Math.max(h, 0.05));
      let c = mixc(cB, cA, 0.35 + 0.4 * hash3(p[0] * 3.1, p[2] * 3.1, 1.7));
      if (k > 0.55 && hash3(p[0] * 2.1, p[2] * 2.1, 5.5) > 0.55) c = mixc(c, P.moss, 0.5);
      return scalec(mixc(c, P.char, darken * 0.4), 0.82 + 0.3 * k);
    },
  });
}

// ─── far-LOD helpers ────────────────────────────────────────────────────────────────────────
export function lodBox(mesh, center, size, color, rot = [0, 0, 0]) {
  addBox(mesh, { center, size, bevel: 0, color, basis: eulerBasis(rot) });
}
