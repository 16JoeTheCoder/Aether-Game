// props.mjs — tiny flat-shaded, vertex-colored mesh kit for the static custom props.
//
// Every primitive builds ONE closed solid. Part.solid() checks it is watertight (no holes) and
// flips it when its signed volume is negative, so winding is always outward.
import { writeGlb } from './glb.mjs';

const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => mul(a, 1 / (len(a) || 1));
export const V = { add, sub, mul, dot, cross, len };

/** Deterministic PRNG so rebuilds are byte-stable. */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** sRGB hex -> linear RGB (COLOR_0 is linear). */
function linear(hex) {
  return [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
}

/** Lighten (k > 0, toward white) or darken (k < 0) an sRGB hex color. */
export function shade(hex, k) {
  return `#${[1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16);
    return Math.round(k >= 0 ? c + (255 - c) * k : c * (1 + k)).toString(16).padStart(2, '0');
  }).join('')}`;
}

/** Scale, then rotate X, Z, Y (tilt first, yaw last), then translate. rot is in degrees. */
function transform(p, { at = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], basis = null } = {}) {
  let [x, y, z] = [p[0] * scale[0], p[1] * scale[1], p[2] * scale[2]];
  if (basis) {
    const [bx, by, bz] = basis;
    [x, y, z] = [0, 1, 2].map((i) => bx[i] * x + by[i] * y + bz[i] * z);
  }
  const [rx, ry, rz] = rot.map((d) => d * DEG);
  [y, z] = [y * Math.cos(rx) - z * Math.sin(rx), y * Math.sin(rx) + z * Math.cos(rx)];
  [x, y] = [x * Math.cos(rz) - y * Math.sin(rz), x * Math.sin(rz) + y * Math.cos(rz)];
  [x, z] = [x * Math.cos(ry) + z * Math.sin(ry), -x * Math.sin(ry) + z * Math.cos(ry)];
  return [x + at[0], y + at[1], z + at[2]];
}

/** Right-handed basis whose local +Y points along `dir`. */
export function basisY(dir) {
  const y = norm(dir);
  const x = norm(cross(y, Math.abs(y[2]) < 0.9 ? [0, 0, 1] : [1, 0, 0]));
  return [x, y, cross(x, y)];
}

export class Part {
  constructor(name, pivot = [0, 0, 0]) {
    this.name = name;
    this.pivot = pivot;
    this.tris = []; // {v: [p0, p1, p2] relative to the pivot, c: sRGB hex}
  }

  /**
   * @param {number[][][]} tris triangles in primitive-local space, consistently wound
   * @param {string|((f: {c: number[], n: number[], i: number}) => string)} color
   */
  solid(tris, color, xf = {}, label = 'solid') {
    const live = tris.filter((t) => len(cross(sub(t[1], t[0]), sub(t[2], t[0]))) > 1e-9);
    const colored = live.map((t, i) => {
      const c = mul(add(add(t[0], t[1]), t[2]), 1 / 3);
      const n = norm(cross(sub(t[1], t[0]), sub(t[2], t[0])));
      return { v: t.map((p) => transform(p, xf)), c: typeof color === 'function' ? color({ c, n, i }) : color };
    });
    const edges = new Map();
    const id = (p) => p.map((x) => Math.round(x * 1e5)).join(',');
    let volume = 0;
    for (const { v } of colored) {
      volume += dot(v[0], cross(v[1], v[2])) / 6;
      for (let e = 0; e < 3; e += 1) {
        const a = id(v[e]);
        const b = id(v[(e + 1) % 3]);
        const k = a < b ? `${a}|${b}` : `${b}|${a}`;
        edges.set(k, (edges.get(k) ?? 0) + (a < b ? 1 : -1));
      }
    }
    if ([...edges.values()].some((n) => n !== 0)) throw new Error(`${this.name}/${label}: open or inconsistently wound solid`);
    if (volume < 0) for (const t of colored) t.v.reverse();
    this.tris.push(...colored);
    return this;
  }

  /** Surface of revolution about +Y. profile: [[radius, y], ...] bottom to top. color may use f.band. */
  lathe({ profile, seg, phase = 0, color, ...xf }) {
    const tris = [];
    const bandOf = [];
    const ring = profile.map(([r, y]) => Array.from({ length: seg }, (_, i) => {
      const a = phase * DEG + (i / seg) * TAU;
      return [r * Math.sin(a), y, r * Math.cos(a)];
    }));
    const push = (t, band, side) => { tris.push(t); bandOf.push({ band, side }); };
    for (let b = 0; b + 1 < profile.length; b += 1) {
      for (let i = 0; i < seg; i += 1) {
        const j = (i + 1) % seg;
        if (profile[b][0] > 0) push([ring[b][i], ring[b][j], ring[b + 1][j]], b, i);
        if (profile[b + 1][0] > 0) push([ring[b][i], ring[b + 1][j], ring[b + 1][i]], b, i);
      }
    }
    const last = profile.length - 1;
    for (let i = 1; i + 1 < seg; i += 1) {
      if (profile[0][0] > 0) push([ring[0][0], ring[0][i + 1], ring[0][i]], -1, i);
      if (profile[last][0] > 0) push([ring[last][0], ring[last][i], ring[last][i + 1]], last, i);
    }
    // degenerate triangles are filtered in solid(), so look the band up by surviving index
    const live = tris.map((t, k) => [t, bandOf[k]]).filter(([t]) => len(cross(sub(t[1], t[0]), sub(t[2], t[0]))) > 1e-9);
    return this.solid(live.map(([t]) => t), typeof color === 'function' ? (f) => color({ ...f, ...live[f.i][1] }) : color, xf, 'lathe');
  }

  /** Arc of a torus about +Y. section: [[dr, dy], ...] convex polygon. Angles in degrees. */
  ring({ R, section, seg, a0 = 0, a1 = 360, color, ...xf }) {
    const full = Math.abs(a1 - a0 - 360) < 1e-6;
    const count = full ? seg : seg + 1;
    const loops = Array.from({ length: count }, (_, i) => {
      const a = (a0 + ((a1 - a0) * i) / seg) * DEG;
      return section.map(([dr, dy]) => [(R + dr) * Math.sin(a), dy, (R + dr) * Math.cos(a)]);
    });
    const tris = [];
    const segOf = [];
    const n = section.length;
    for (let i = 0; i < seg; i += 1) {
      const a = loops[i];
      const b = loops[(i + 1) % count];
      for (let k = 0; k < n; k += 1) {
        const l = (k + 1) % n;
        tris.push([a[k], b[k], b[l]], [a[k], b[l], a[l]]);
        segOf.push({ seg: i, side: k }, { seg: i, side: k });
      }
    }
    if (!full) {
      const end = loops[count - 1];
      for (let k = 1; k + 1 < n; k += 1) {
        tris.push([loops[0][0], loops[0][k], loops[0][k + 1]], [end[0], end[k + 1], end[k]]);
        segOf.push({ seg: -1, side: -1 }, { seg: seg, side: -1 });
      }
    }
    return this.solid(tris, typeof color === 'function' ? (f) => color({ ...f, ...segOf[f.i] }) : color, xf, 'ring');
  }

  /** Box with chamfered edges. */
  box({ size, bevel = 0, color, ...xf }) {
    const h = size.map((s) => s / 2);
    const b = Math.min(bevel, ...h.map((x) => x * 0.9));
    const tris = [];
    // vertex of corner (sx,sy,sz) lying on the face whose normal axis is `axis`
    const p = (s, axis) => [0, 1, 2].map((i) => s[i] * (i === axis ? h[i] : h[i] - b));
    const quad = (a, q, c, d) => {
      const nrm = cross(sub(q, a), sub(c, a));
      const out = dot(nrm, add(add(a, q), add(c, d))) >= 0;
      tris.push(...(out ? [[a, q, c], [a, c, d]] : [[a, c, q], [a, d, c]]));
    };
    const tri = (a, q, c) => tris.push(dot(cross(sub(q, a), sub(c, a)), add(add(a, q), c)) >= 0 ? [a, q, c] : [a, c, q]);
    for (let axis = 0; axis < 3; axis += 1) {
      const u = (axis + 1) % 3;
      const v = (axis + 2) % 3;
      for (const s of [-1, 1]) {
        const corner = (su, sv) => { const c = []; c[axis] = s; c[u] = su; c[v] = sv; return p(c, axis); };
        quad(corner(-1, -1), corner(1, -1), corner(1, 1), corner(-1, 1));
      }
      if (b > 0) {
        for (const su of [-1, 1]) {
          for (const sv of [-1, 1]) {
            const c = (sa) => { const x = []; x[axis] = sa; x[u] = su; x[v] = sv; return x; };
            quad(p(c(-1), u), p(c(1), u), p(c(1), v), p(c(-1), v));
          }
        }
      }
    }
    if (b > 0) {
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) tri(p([sx, sy, sz], 0), p([sx, sy, sz], 1), p([sx, sy, sz], 2));
    }
    return this.solid(tris, color, xf, 'box');
  }

  /** Simple polygon in XY extruded along Z (depth centred on z=0), optionally with chamfered rims. */
  extrude({ poly, depth, bevel = 0, color, ...xf }) {
    const area = poly.reduce((s, p, i) => { const q = poly[(i + 1) % poly.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0);
    const pts = area >= 0 ? poly : [...poly].reverse(); // counter-clockwise
    const n = pts.length;
    const inset = pts.map((p, i) => {
      if (!bevel) return p;
      const edge = (a, b) => { const d = [b[0] - a[0], b[1] - a[1]]; const l = Math.hypot(...d); return [-d[1] / l, d[0] / l]; };
      const n0 = edge(pts[(i + n - 1) % n], p);
      const n1 = edge(p, pts[(i + 1) % n]);
      const k = bevel / Math.max(0.3, 1 + n0[0] * n1[0] + n0[1] * n1[1]);
      return [p[0] + (n0[0] + n1[0]) * k, p[1] + (n0[1] + n1[1]) * k];
    });
    const h = depth / 2;
    const loops = bevel
      ? [inset.map((p) => [...p, -h]), pts.map((p) => [...p, -h + bevel]), pts.map((p) => [...p, h - bevel]), inset.map((p) => [...p, h])]
      : [pts.map((p) => [...p, -h]), pts.map((p) => [...p, h])];
    const tris = [];
    for (let l = 0; l + 1 < loops.length; l += 1) {
      for (let i = 0; i < n; i += 1) {
        const j = (i + 1) % n;
        tris.push([loops[l][i], loops[l][j], loops[l + 1][j]], [loops[l][i], loops[l + 1][j], loops[l + 1][i]]);
      }
    }
    const caps = earClip(inset);
    for (const [a, b, c] of caps) {
      tris.push([loops[0][a], loops[0][c], loops[0][b]]);
      tris.push([loops.at(-1)[a], loops.at(-1)[b], loops.at(-1)[c]]);
    }
    return this.solid(tris, color, xf, 'extrude');
  }

  /** Tapered polygonal tube along a polyline (beams, legs, ribs, bones). */
  tube({ points, radii, seg = 4, phase = 45, color, ...xf }) {
    const dirs = points.map((p, i) => norm(add(
      i > 0 ? norm(sub(p, points[i - 1])) : [0, 0, 0],
      i + 1 < points.length ? norm(sub(points[i + 1], p)) : [0, 0, 0],
    )));
    let side = null;
    const loops = points.map((p, i) => {
      const d = dirs[i];
      const ref = side ?? (Math.abs(d[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]);
      side = norm(sub(ref, mul(d, dot(ref, d)))); // parallel transport keeps the loop untwisted
      const up = cross(d, side);
      const r = Array.isArray(radii) ? radii[i] : radii;
      return Array.from({ length: seg }, (_, k) => {
        const a = phase * DEG + (k / seg) * TAU;
        return add(p, add(mul(side, r * Math.cos(a)), mul(up, r * Math.sin(a))));
      });
    });
    const tris = [];
    const spanOf = [];
    for (let l = 0; l + 1 < loops.length; l += 1) {
      for (let i = 0; i < seg; i += 1) {
        const j = (i + 1) % seg;
        tris.push([loops[l][i], loops[l][j], loops[l + 1][j]], [loops[l][i], loops[l + 1][j], loops[l + 1][i]]);
        spanOf.push(l, l);
      }
    }
    for (let i = 1; i + 1 < seg; i += 1) {
      tris.push([loops[0][0], loops[0][i + 1], loops[0][i]], [loops.at(-1)[0], loops.at(-1)[i], loops.at(-1)[i + 1]]);
      spanOf.push(0, loops.length - 2);
    }
    return this.solid(tris, typeof color === 'function' ? (f) => color({ ...f, span: spanOf[f.i] }) : color, xf, 'tube');
  }

  /** Geodesic sphere (detail 0 = 20 tris, 1 = 80, 2 = 320), radius per direction for rocks. */
  ico({ r, detail = 1, radius = null, color, floor = null, ...xf }) {
    const { verts, faces } = icosphere(detail);
    const pos = verts.map((d) => {
      const p = mul(d, radius ? radius(d) : r);
      if (floor !== null && p[1] < floor) p[1] = floor;
      return p;
    });
    return this.solid(faces.map((f) => f.map((i) => pos[i])), color, xf, 'ico');
  }
}

export function icosphere(detail) {
  const t = (1 + Math.sqrt(5)) / 2;
  const verts = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t], [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]].map(norm);
  let faces = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  for (let d = 0; d < detail; d += 1) {
    const cache = new Map();
    const mid = (a, b) => {
      const k = a < b ? `${a}_${b}` : `${b}_${a}`;
      if (!cache.has(k)) { cache.set(k, verts.length); verts.push(norm(add(verts[a], verts[b]))); }
      return cache.get(k);
    };
    faces = faces.flatMap(([a, b, c]) => {
      const ab = mid(a, b); const bc = mid(b, c); const ca = mid(c, a);
      return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]];
    });
  }
  return { verts, faces };
}

/** Ear clipping of a counter-clockwise simple polygon -> index triples. */
function earClip(pts) {
  const idx = pts.map((_, i) => i);
  const out = [];
  const area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  while (idx.length > 3) {
    let found = -1;
    for (let k = 0; k < idx.length && found < 0; k += 1) {
      const [i, j, l] = [idx[(k + idx.length - 1) % idx.length], idx[k], idx[(k + 1) % idx.length]];
      if (area(pts[i], pts[j], pts[l]) <= 1e-10) continue;
      const blocked = idx.some((m) => m !== i && m !== j && m !== l
        && area(pts[i], pts[j], pts[m]) >= 0 && area(pts[j], pts[l], pts[m]) >= 0 && area(pts[l], pts[i], pts[m]) >= 0);
      if (!blocked) { out.push([i, j, l]); found = k; }
    }
    if (found < 0) throw new Error('earClip: polygon is not simple');
    idx.splice(found, 1);
  }
  out.push([...idx]);
  return out;
}

export function bounds(parts) {
  const min = [Infinity, Infinity, Infinity];
  const max = [-Infinity, -Infinity, -Infinity];
  for (const part of parts) {
    for (const t of part.tris) {
      for (const v of t.v) {
        for (let i = 0; i < 3; i += 1) {
          const x = v[i];
          min[i] = Math.min(min[i], x);
          max[i] = Math.max(max[i], x);
        }
      }
    }
  }
  return { min, max, size: [0, 1, 2].map((i) => max[i] - min[i]) };
}

/**
 * Write parts as one GLB: root node = parts[0] (named `name`), every other part a named child node
 * whose translation is its pivot. Part geometry is authored in model space and rebased here.
 */
export function writeProp(file, name, parts) {
  const chunks = [];
  let offset = 0;
  const json = {
    asset: { version: '2.0', generator: 'aether build_custom_props' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [],
    meshes: [],
    materials: [{ name: 'vcol', pbrMetallicRoughness: { baseColorFactor: [1, 1, 1, 1], metallicFactor: 0, roughnessFactor: 0.75 } }],
    accessors: [],
    bufferViews: [],
    buffers: [{ byteLength: 0 }],
  };
  const accessor = (data, type, componentType, target, extra = {}) => {
    const buf = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    json.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: buf.length, target });
    chunks.push(buf);
    offset += buf.length;
    const comps = { SCALAR: 1, VEC3: 3, VEC4: 4 }[type];
    json.accessors.push({ bufferView: json.bufferViews.length - 1, componentType, count: data.length / comps, type, ...extra });
    return json.accessors.length - 1;
  };
  for (const [index, part] of parts.entries()) {
    const seen = new Map();
    const pos = []; const nrm = []; const tan = []; const col = []; const indices = [];
    for (const t of part.tris) {
      const n = norm(cross(sub(t.v[1], t.v[0]), sub(t.v[2], t.v[0])));
      const tg = norm(cross(Math.abs(n[1]) < 0.99 ? [0, 1, 0] : [1, 0, 0], n));
      const c = linear(t.c);
      for (const world of t.v) {
        const p = sub(world, part.pivot);
        const key = [...p, ...n, ...c].map((x) => Math.round(x * 1e5)).join(',');
        if (!seen.has(key)) {
          seen.set(key, pos.length / 3);
          pos.push(...p); nrm.push(...n); tan.push(...tg, 1); col.push(...c, 1);
        }
        indices.push(seen.get(key));
      }
    }
    const positions = new Float32Array(pos);
    const min = [Infinity, Infinity, Infinity];
    const max = [-Infinity, -Infinity, -Infinity];
    positions.forEach((x, i) => { min[i % 3] = Math.min(min[i % 3], x); max[i % 3] = Math.max(max[i % 3], x); });
    const attributes = {
      POSITION: accessor(positions, 'VEC3', 5126, 34962, { min, max }),
      NORMAL: accessor(new Float32Array(nrm), 'VEC3', 5126, 34962),
      TANGENT: accessor(new Float32Array(tan), 'VEC4', 5126, 34962),
      COLOR_0: accessor(new Float32Array(col), 'VEC4', 5126, 34962),
    };
    const nodeName = index === 0 ? name : part.name;
    json.meshes.push({ name: `${nodeName}_mesh`, primitives: [{ attributes, indices: accessor(new Uint32Array(indices), 'SCALAR', 5125, 34963), material: 0 }] });
    const node = { name: nodeName, mesh: index };
    if (index > 0) node.translation = sub(part.pivot, parts[0].pivot);
    json.nodes.push(node);
  }
  if (parts.length > 1) json.nodes[0].children = parts.slice(1).map((_, i) => i + 1);
  writeGlb(file, json, Buffer.concat(chunks));
}
