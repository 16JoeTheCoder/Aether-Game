// jarvis_mesh.mjs — small hard-surface modelling kit used only by build_jarvis.mjs.
// A part is { v: [[x,y,z]], f: [{ i: [indices], c: 'colourKey' }] }. Pure JS, no dependencies.
import { qFromAxisAngle, qMul, qNormalize } from './rig.mjs';

/** Build detail: 0 = full, 1 and 2 = lighter sources for LOD1/LOD2. */
export const detail = { level: 0 };

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => { const l = Math.hypot(...a) || 1; return mul(a, 1 / l); };
export const lerp = (a, b, t) => a + (b - a) * t;
export const rad = (d) => (d * Math.PI) / 180;

/** Euler degrees to quaternion, applied X first, then Y, then Z (fixed axes). */
export function quat(x = 0, y = 0, z = 0) {
  return qNormalize(qMul(qFromAxisAngle([0, 0, 1], rad(z)), qMul(qFromAxisAngle([0, 1, 0], rad(y)), qFromAxisAngle([1, 0, 0], rad(x)))));
}
export function qRot(q, v) {
  const u = [q[0], q[1], q[2]];
  const t = mul(cross(u, v), 2);
  return add(add(v, mul(t, q[3])), cross(u, t));
}

/** Rotate (degrees), then translate a part. */
export function place(part, t = [0, 0, 0], r = [0, 0, 0]) {
  const q = quat(...r);
  return { v: part.v.map((p) => add(qRot(q, p), t)), f: part.f };
}
export const placeQ = (part, t, q) => ({ v: part.v.map((p) => add(qRot(q, p), t)), f: part.f });

/** Mirror across x = 0 (winding flipped so faces stay outward). */
export const mirrorX = (part) => ({
  v: part.v.map(([x, y, z]) => [-x, y, z]),
  f: part.f.map(({ i, c }) => ({ i: [...i].reverse(), c })),
});

export function merge(...parts) {
  const out = { v: [], f: [] };
  for (const p of parts.flat(Infinity)) {
    const base = out.v.length;
    for (const v of p.v) out.v.push(v);
    for (const f of p.f) out.f.push({ i: f.i.map((k) => k + base), c: f.c });
  }
  return out;
}

/** Flip a closed shell when its signed volume is negative. */
function outward(part) {
  let vol = 0;
  for (const { i } of part.f) {
    for (let k = 1; k + 1 < i.length; k += 1) vol += dot(part.v[i[0]], cross(part.v[i[k]], part.v[i[k + 1]]));
  }
  if (vol < 0) for (const f of part.f) f.i = [...f.i].reverse();
  return part;
}

/** Skin equal-length closed rings. colour(ring, segment) picks a key; ends are fan-capped. */
export function loft(rings, colour, { capStart, capEnd } = {}) {
  const pick = typeof colour === 'function' ? colour : () => colour;
  const n = rings[0].length;
  const part = { v: rings.flat(), f: [] };
  for (let r = 0; r + 1 < rings.length; r += 1) {
    for (let s = 0; s < n; s += 1) {
      const t = (s + 1) % n;
      part.f.push({ i: [r * n + s, r * n + t, (r + 1) * n + t, (r + 1) * n + s], c: pick(r, s) });
    }
  }
  const cap = (r, c, flip) => {
    const centre = mul(rings[r].reduce(add), 1 / n);
    part.v.push(centre);
    const m = part.v.length - 1;
    for (let s = 0; s < n; s += 1) {
      const tri = [m, r * n + ((s + 1) % n), r * n + s];
      part.f.push({ i: flip ? tri.reverse() : tri, c });
    }
  };
  cap(0, capStart ?? pick(0, 0), false);
  cap(rings.length - 1, capEnd ?? pick(rings.length - 2, 0), true);
  return outward(part);
}

/** Box with every edge chamfered; long axis = z. taper scales the +z end. */
export function box(sx, sy, sz, b, colour, { taper = [1, 1], shift = [0, 0], cap } = {}) {
  const cut = detail.level === 0 ? b >= 0.0065 : detail.level === 1 && b >= 0.012; // small boxes get square corners
  const ring = (z, inset, k) => {
    const x = (sx / 2) * lerp(1, taper[0], k) - inset;
    const y = (sy / 2) * lerp(1, taper[1], k) - inset;
    const [ox, oy] = mul([...shift, 0], k);
    if (!cut) return [[x, -y, z], [x, y, z], [-x, y, z], [-x, -y, z]].map(([px, py]) => [px + ox, py + oy, z]);
    return [[x - b, -y], [x, -y + b], [x, y - b], [x - b, y], [-x + b, y], [-x, y - b], [-x, -y + b], [-x + b, -y]]
      .map(([px, py]) => [px + ox, py + oy, z]);
  };
  if (detail.level === 2 || (detail.level === 1 && !cut)) return loft([ring(-sz / 2, 0, 0), ring(sz / 2, 0, 1)], colour, { capStart: cap, capEnd: cap });
  return loft([ring(-sz / 2, b * 0.8, 0), ring(-sz / 2 + b, 0, 0), ring(sz / 2 - b, 0, 1), ring(sz / 2, b * 0.8, 1)], colour, { capStart: cap, capEnd: cap });
}

/** Revolve [[radius, height], ...] about +y. closed: profile is a loop (rings); otherwise the ends are capped. */
export function lathe(profile, fullSegs, colour, { closed = false, phase = 0 } = {}) {
  const segs = Math.max(6, Math.round(fullSegs * [0.8, 0.5, 0.3][detail.level]));
  const pick = typeof colour === 'function' ? colour : (r) => (Array.isArray(colour) ? colour[r] : colour); // (ring, segment, segments)
  const ring = ([r, h]) => Array.from({ length: segs }, (_, s) => {
    const a = ((s + phase) / segs) * Math.PI * 2;
    return [Math.cos(a) * r, h, Math.sin(a) * r];
  });
  if (!closed) return loft(profile.map(ring), (r, s) => pick(r, s, segs));
  const part = { v: profile.map(ring).flat(), f: [] };
  for (let r = 0; r < profile.length; r += 1) {
    const q = (r + 1) % profile.length;
    for (let s = 0; s < segs; s += 1) {
      const t = (s + 1) % segs;
      part.f.push({ i: [r * segs + s, r * segs + t, q * segs + t, q * segs + s], c: pick(r, s, segs) });
    }
  }
  return outward(part);
}

/** True on `count` evenly spaced segments of a lathe, whatever its detail level. */
export const tick = (s, segs, count) => (s * count) % segs < count;

/** Bevelled slab from a convex/star outline in the xy plane, thickness along z. */
export function slab(outline, thick, bevel, colour, face = colour) {
  const c = mul(outline.map(([x, y]) => [x, y, 0]).reduce(add), 1 / outline.length);
  const inset = ([x, y]) => {
    const d = [x - c[0], y - c[1]];
    const l = Math.hypot(...d) || 1;
    return [c[0] + d[0] * (1 - bevel / l), c[1] + d[1] * (1 - bevel / l)];
  };
  const h = thick / 2;
  const at = (pts, z) => pts.map(([x, y]) => [x, y, z]);
  const small = outline.map(inset);
  return loft([at(small, -h), at(outline, -h + bevel * 0.7), at(outline, h - bevel * 0.7), at(small, h)], colour, { capStart: face, capEnd: face });
}

/** Faceted double-sided gem: flat rim band of half-thickness `rim`, raised ridge point on both sides. */
export function gem(outline, height, centre, colours, rim = 0) {
  const n = outline.length;
  const v = [...outline.map(([x, y]) => [x, y, rim]), ...outline.map(([x, y]) => [x, y, -rim]), [...centre, height], [...centre, -height]];
  const f = [];
  for (let s = 0; s < n; s += 1) {
    const t = (s + 1) % n;
    const c = colours[s % colours.length];
    f.push({ i: [s, t, 2 * n], c }, { i: [n + t, n + s, 2 * n + 1], c }, { i: [s, n + s, n + t, t], c });
  }
  return outward({ v, f });
}

/** Armour plate that follows a parametric surface S(u,v): chamfered border, skirt sunk under the surface. */
export function plate(S, [u0, u1], [v0, v1], [fu, fv], thick, colour, { bevel = 0.006, edge = colour, sink = 0.012 } = {}) {
  const [nu, nv] = [fu, fv].map((n) => Math.max(1, Math.round(n * [1, 0.6, 0.34][detail.level])));
  const e = 1e-3;
  const centre = S.centre;
  const normal = (u, v) => {
    const n = norm(cross(sub(S(u + e, v), S(u - e, v)), sub(S(u, v + e), S(u, v - e))));
    return dot(n, sub(S(u, v), centre(u, v))) < 0 ? mul(n, -1) : n;
  };
  const um = (u0 + u1) / 2;
  const vm = (v0 + v1) / 2;
  const bu = bevel / (Math.hypot(...sub(S(um + e, vm), S(um - e, vm))) / (2 * e));
  const bv = bevel / (Math.hypot(...sub(S(um, vm + e), S(um, vm - e))) / (2 * e));
  const at = (u, v, h) => add(S(u, v), mul(normal(u, v), h));
  const part = { v: [], f: [] };
  const grid = (a, b) => a * (nv + 1) + b;
  for (let a = 0; a <= nu; a += 1) {
    for (let b = 0; b <= nv; b += 1) part.v.push(at(lerp(u0 + bu, u1 - bu, a / nu), lerp(v0 + bv, v1 - bv, b / nv), thick));
  }
  for (let a = 0; a < nu; a += 1) {
    for (let b = 0; b < nv; b += 1) part.f.push({ i: [grid(a, b), grid(a + 1, b), grid(a + 1, b + 1), grid(a, b + 1)], c: colour });
  }
  const loop = [];
  for (let a = 0; a < nu; a += 1) loop.push([a, 0]);
  for (let b = 0; b < nv; b += 1) loop.push([nu, b]);
  for (let a = nu; a > 0; a -= 1) loop.push([a, nv]);
  for (let b = nv; b > 0; b -= 1) loop.push([0, b]);
  const n = loop.length;
  const base = part.v.length;
  for (const h of [thick - bevel * 0.8, -sink]) {
    for (const [a, b] of loop) part.v.push(at(lerp(u0, u1, a / nu), lerp(v0, v1, b / nv), h));
  }
  for (let s = 0; s < n; s += 1) {
    const t = (s + 1) % n;
    part.f.push({ i: [grid(...loop[t]), grid(...loop[s]), base + s, base + t], c: edge });
    part.f.push({ i: [base + t, base + s, base + n + s, base + n + t], c: edge });
  }
  const [p, q, r] = part.f[0].i.map((k) => part.v[k]);
  if (dot(cross(sub(q, p), sub(r, p)), normal(u0 + bu, v0 + bv)) < 0) for (const f of part.f) f.i = [...f.i].reverse();
  return part;
}

/** Catmull-Rom through [[t, a, b, ...]] rows sorted by t; returns the interpolated value columns. */
export function curve(rows) {
  return (t) => {
    let k = rows.findIndex((r) => r[0] >= t);
    if (k < 0) k = rows.length - 1;
    k = Math.max(1, k);
    const [p0, p1, p2, p3] = [rows[Math.max(0, k - 2)], rows[k - 1], rows[k], rows[Math.min(rows.length - 1, k + 1)]];
    const x = (t - p1[0]) / (p2[0] - p1[0] || 1);
    return p1.slice(1).map((_, c) => {
      const [a, b, d, g] = [p0[c + 1], p1[c + 1], p2[c + 1], p3[c + 1]];
      return 0.5 * (2 * b + (d - a) * x + (2 * a - 5 * b + 4 * d - g) * x * x + (3 * b - a - 3 * d + g) * x ** 3);
    });
  };
}

/** Triangulate with angle-limited smooth normals. Returns corners [{p, n, c}] in threes. */
export function corners(part, angleDeg = 38) {
  const limit = Math.cos(rad(angleDeg));
  const key = (p) => p.map((x) => Math.round(x * 1e5)).join(',');
  const tris = [];
  for (const { i, c } of part.f) {
    for (let k = 1; k + 1 < i.length; k += 1) {
      const p = [part.v[i[0]], part.v[i[k]], part.v[i[k + 1]]];
      const x = cross(sub(p[1], p[0]), sub(p[2], p[0]));
      if (Math.hypot(...x) > 1e-10) tris.push({ p, x, n: norm(x), c });
    }
  }
  const around = new Map();
  for (const t of tris) for (const p of t.p) {
    const k = key(p);
    if (!around.has(k)) around.set(k, []);
    around.get(k).push(t);
  }
  return tris.flatMap((t) => t.p.map((p) => ({
    p, c: t.c, n: norm(around.get(key(p)).filter((o) => dot(o.n, t.n) >= limit).reduce((s, o) => add(s, o.x), [0, 0, 0])),
  })));
}
