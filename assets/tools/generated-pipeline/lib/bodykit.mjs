// bodykit.mjs — reuse finished pack bodies: load a skinned glTF, move it onto the 65-joint UAL rig, turn its texture
// into vertex colours, and fit armour plates to its real surface. Nothing here models a body from scratch.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { getAccessorRows, readGlb } from './glb.mjs';
import { add, cross, dot, mul, norm, sub } from './meshkit.mjs';

const RIG_REF = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1')), '..', '..', '..', 'rig-ref');
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);

/** Minimal 8-bit PNG reader (grey, RGB, RGBA; not interlaced). Returns sample(u, v) -> linear RGB. */
export function readPng(file) {
  const b = fs.readFileSync(file), width = b.readUInt32BE(16), height = b.readUInt32BE(20), depth = b[24], type = b[25];
  const channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[type];
  if (depth !== 8 || !channels || b[28]) throw new Error(`${file}: only 8-bit, non-interlaced, non-palette PNG`);
  const idat = [];
  for (let at = 8; at < b.length;) { const n = b.readUInt32BE(at); if (b.toString('latin1', at + 4, at + 8) === 'IDAT') idat.push(b.subarray(at + 8, at + 8 + n)); at += n + 12; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = width * channels, px = Buffer.alloc(stride * height);
  for (let y = 0; y < height; y += 1) {
    const f = raw[y * (stride + 1)];
    for (let x = 0; x < stride; x += 1) {
      const l = x >= channels ? px[y * stride + x - channels] : 0, u = y ? px[(y - 1) * stride + x] : 0, c = y && x >= channels ? px[(y - 1) * stride + x - channels] : 0;
      const p = l + u - c, pa = Math.abs(p - l), pb = Math.abs(p - u), pc = Math.abs(p - c);
      px[y * stride + x] = raw[y * (stride + 1) + 1 + x] + [0, l, u, (l + u) >> 1, pa <= pb && pa <= pc ? l : pb <= pc ? u : c][f];
    }
  }
  const wrap = (v, n) => Math.min(n - 1, Math.floor((v - Math.floor(v)) * n));
  return (u, v) => { const o = wrap(v, height) * stride + wrap(u, width) * channels; return (channels < 3 ? [0, 0, 0] : [0, 1, 2]).map((k) => linear(px[o + k] / 255)); };
}

const rows3 = (m) => [[m[0], m[4], m[8], m[12]], [m[1], m[5], m[9], m[13]], [m[2], m[6], m[10], m[14]]];
const apply = (M, p, w = 1) => M.map((r) => r[0] * p[0] + r[1] * p[1] + r[2] * p[2] + r[3] * w);
const inverse = (M) => { const T = [0, 1, 2].map((i) => [0, 1, 2].map((k) => M[k][i])); return T.map((r) => [...r, -(r[0] * M[0][3] + r[1] * M[1][3] + r[2] * M[2][3])]); };
const times = (A, B) => A.map((r) => [0, 1, 2, 3].map((k) => r[0] * B[0][k] + r[1] * B[1][k] + r[2] * B[2][k] + (k === 3 ? r[3] : 0)));

/** Every mesh of a skinned pack model, re-posed from its own bind pose to that of `rigFile` (default: the UAL rig). */
export function loadBody(file, rigFile = path.join(RIG_REF, 'humanoid_base.glb')) {
  const dir = path.dirname(file);
  let json, bin;
  if (file.endsWith('.glb')) ({ json, bin } = readGlb(file));
  else { json = JSON.parse(fs.readFileSync(file)); bin = fs.readFileSync(path.join(dir, decodeURI(json.buffers[0].uri))); }
  const rig = readGlb(rigFile), rs = rig.json.skins[0];
  const ref = new Map(getAccessorRows(rig.json, rig.bin, rs.inverseBindMatrices).map((m, i) => [rig.json.nodes[rs.joints[i]].name, inverse(rows3(m))]));
  const png = new Map();
  return json.nodes.filter((n) => n.mesh !== undefined && n.skin !== undefined).flatMap((n) => {
    const skin = json.skins[n.skin], names = skin.joints.map((j) => json.nodes[j].name);
    const move = getAccessorRows(json, bin, skin.inverseBindMatrices).map((m, i) => times(ref.get(names[i]), rows3(m)));
    return json.meshes[n.mesh].primitives.map((prim) => {
      const get = (k) => (prim.attributes[k] === undefined ? null : getAccessorRows(json, bin, prim.attributes[k]));
      const material = json.materials[prim.material], tex = material.pbrMetallicRoughness?.baseColorTexture;
      const uri = tex && json.images[json.textures[tex.index].source].uri;
      if (uri && !png.has(uri)) png.set(uri, readPng(path.join(dir, decodeURI(uri))));
      const P = get('POSITION'), N = get('NORMAL'), J = get('JOINTS_0'), W = get('WEIGHTS_0'), UV = get('TEXCOORD_0');
      const verts = P.map((p, i) => {
        let pos = [0, 0, 0], nor = [0, 0, 0], total = 0;
        const weights = [];
        J[i].forEach((j, k) => { const w = W[i][k]; if (w <= 0) return; total += w; pos = add(pos, mul(apply(move[j], p), w)); nor = add(nor, mul(apply(move[j], N[i], 0), w)); weights.push([names[j], w]); });
        weights.sort((a, b) => b[1] - a[1]);
        return { p: mul(pos, 1 / total), n: norm(nor), w: weights.map(([b, w]) => [b, w / total]), bone: weights[0][0], tex: uri ? png.get(uri)(...UV[i]) : [0.5, 0.5, 0.5] };
      });
      return { name: material.name, verts, idx: getAccessorRows(json, bin, prim.indices).flat() };
    });
  });
}

/** Pushes clothing out until every vertex clears the body it was not made for. */
export function fitOver(part, bodies, margin) {
  const skin = bodies.flatMap((b) => b.verts), CELL = 0.06, grid = new Map();
  const cell = (p) => p.map((v) => Math.floor(v / CELL));
  for (const v of skin) { const k = cell(v.p).join(); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(v); }
  for (const v of part.verts) {
    const c = cell(v.p);
    let best = null, d = 0.012;
    for (let x = -1; x <= 1; x += 1) for (let y = -1; y <= 1; y += 1) for (let z = -1; z <= 1; z += 1) for (const s of grid.get(`${c[0] + x},${c[1] + y},${c[2] + z}`) ?? []) {
      const e = sub(v.p, s.p), q = dot(e, e);
      if (q < d && dot(s.n, v.n) > 0) { d = q; best = s; }
    }
    if (best) { const lack = margin - dot(sub(v.p, best.p), best.n); if (lack > 0) v.p = add(v.p, mul(best.n, lack)); }
  }
  return part;
}

/** Something writeCharacter can bake: pack meshes and meshkit Models merged into one skinned mesh. */
export class Merge {
  constructor() { this.items = []; }

  model(m) { this.items.push({ bake: (j) => m.bake(j) }); return this; }

  /** paint(vert) -> [r, g, b, a] linear, or null to drop the vertex's triangles. `inflate` is metres, or (vert) => metres. */
  body(part, paint, inflate = 0) {
    this.items.push({ bake: (joints) => {
      const out = { pos: [], nor: [], tan: [], col: [], joints: [], weights: [], idx: [] }, map = new Map();
      const colors = part.verts.map(paint);
      for (let i = 0; i < part.idx.length; i += 3) {
        const tri = part.idx.slice(i, i + 3);
        if (tri.some((v) => !colors[v])) continue;
        for (const v of tri) {
          if (!map.has(v)) {
            const { p, n, w } = part.verts[v];
            map.set(v, out.pos.length);
            out.pos.push(add(p, mul(n, typeof inflate === 'function' ? inflate(part.verts[v]) : inflate))); out.nor.push(n); out.col.push(colors[v]);
            out.tan.push([...norm(cross(Math.abs(n[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], n)), 1]);
            out.joints.push([0, 1, 2, 3].map((k) => (w[k] ? joints.get(w[k][0]) : 0))); out.weights.push([0, 1, 2, 3].map((k) => (w[k] ? w[k][1] : 0)));
          }
          out.idx.push(map.get(v));
        }
      }
      return out;
    } });
    return this;
  }

  bake(joints) {
    const out = { pos: [], nor: [], tan: [], col: [], joints: [], weights: [], idx: [] };
    for (const item of this.items) {
      const b = item.bake(joints), base = out.pos.length;
      for (const k of Object.keys(out)) for (const v of b[k]) out[k].push(k === 'idx' ? v + base : v);
    }
    return out;
  }
}

/** The skin of a real body as a meshkit surface: rays from the axis A + D*t, so Model.wrap() plates sit on it exactly. */
export class BodySurface {
  constructor(parts, bones, A, D, F, R, reach = 0.4) {
    Object.assign(this, { A, D, F, R, reach, cache: new Map() });
    this.tris = [];
    for (const part of parts) for (let i = 0; i < part.idx.length; i += 3) {
      const v = [0, 1, 2].map((k) => part.verts[part.idx[i + k]]);
      if (v.some((x) => bones.test(x.bone))) this.tris.push(v.map((x) => x.p));
    }
  }

  radius(u, t) {
    const key = `${Math.round(u * 4)}|${Math.round(t * 2000)}`;
    if (this.cache.has(key)) return this.cache.get(key);
    const o = add(this.A, mul(this.D, t)), a = (u * Math.PI) / 180, d = add(mul(this.F, Math.cos(a)), mul(this.R, Math.sin(a)));
    let best = 0;
    for (const [p, q, r] of this.tris) {
      const e1 = sub(q, p), e2 = sub(r, p), h = cross(d, e2), det = dot(e1, h);
      if (Math.abs(det) < 1e-12) continue;
      const s = sub(o, p), x = dot(s, h) / det;
      if (x < 0 || x > 1) continue;
      const k = cross(s, e1), y = dot(d, k) / det;
      if (y < 0 || x + y > 1) continue;
      const hit = dot(e2, k) / det;
      if (hit > best && hit < this.reach) best = hit;
    }
    this.cache.set(key, best);
    return best;
  }

  raw(u, t) {
    let r = 0, n = 0;
    for (const du of [-9, 0, 9]) for (const dt of [-0.012, 0, 0.012]) { const v = this.radius(u + du, t + dt); if (v) { r += v; n += 1; } }
    const a = (u * Math.PI) / 180;
    return add(add(this.A, mul(this.D, t)), mul(add(mul(this.F, Math.cos(a)), mul(this.R, Math.sin(a))), Math.max(n ? r / n : 0.05, this.radius(u, t))));
  }

  outward(u, t) {
    const a = (u * Math.PI) / 180, radial = add(mul(this.F, Math.cos(a)), mul(this.R, Math.sin(a)));
    const n = norm(cross(sub(this.raw(u + 8, t), this.raw(u - 8, t)), sub(this.raw(u, t + 0.02), this.raw(u, t - 0.02))));
    return norm(add(radial, mul(n, dot(n, radial) < 0 ? -1 : 1)));
  }

  point(u, t, off = 0) { return off ? add(this.raw(u, t), mul(this.outward(u, t), off)) : this.raw(u, t); }
}
