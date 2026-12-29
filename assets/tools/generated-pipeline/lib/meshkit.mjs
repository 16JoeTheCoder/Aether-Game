// Small hard-surface mesh kit for skinned, vertex-colored GLBs (used by build_iron_man.mjs).
// A Part collects flat-colored polygons in bind-pose space; normals are smoothed per part by crease angle.

export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const norm = (a) => { const l = Math.hypot(...a) || 1; return mul(a, 1 / l); };
const lerp = (a, b, t) => a + (b - a) * t;
const RAD = Math.PI / 180;

/** '#rrggbb' (sRGB) -> linear RGB, optionally scaled. */
export function hex(color, scale = 1) {
  return [1, 3, 5].map((i) => {
    const c = parseInt(color.slice(i, i + 2), 16) / 255;
    return Math.min(1, (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4) * scale);
  });
}
const shade = (c, s) => c.map((v) => Math.min(1, v * s));

export class Model {
  /** `detail` scales the subdivision counts passed to lathe/skin/wrap; `simple` drops bevels (far LODs). */
  constructor(detail = 1, simple = false) { this.faces = []; this.part = 0; this.detail = detail; this.simple = simple; }

  count(n, min) { return Math.max(min, Math.round(n * this.detail)); }

  /** Start a new smoothing group bound to `bone` (name, or (point) => [[name, weight], ...]). */
  begin(bone) { this.part += 1; this.bone = bone; return this; }

  /** Polygon whose winding is fixed so that its normal agrees with `out`. */
  face(points, color, out) {
    let n = [0, 0, 0];
    for (let i = 1; i + 1 < points.length; i += 1) n = add(n, cross(sub(points[i], points[0]), sub(points[i + 1], points[0])));
    if (Math.hypot(...n) < 1e-10) return;
    const pts = dot(n, out) < 0 ? [...points].reverse() : points;
    this.faces.push({ pts, color, n: norm(dot(n, out) < 0 ? mul(n, -1) : n), part: this.part, bone: this.bone });
  }

  /** Append an X-mirrored copy of every face added since `from`, renaming *_l bones to *_r. */
  mirror(from) {
    const base = this.part + 1;
    const swap = (name) => name.replace(/_l$/, '_r');
    for (const f of this.faces.slice(from)) {
      const bone = typeof f.bone === 'string' ? swap(f.bone) : (p) => f.bone([-p[0], p[1], p[2]]).map(([b, w]) => [swap(b), w]);
      const flip = (p) => [-p[0], p[1], p[2]];
      this.faces.push({ pts: f.pts.map(flip).reverse(), color: f.color, n: flip(f.n), part: base + f.part, bone });
    }
    this.part = base + this.part;
  }

  // ---- primitives -------------------------------------------------------------------------

  /** Chamfered box: center, half extents, chamfer, axes [x, y, z]. */
  box(center, half, chamfer, color, axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]], edgeColor = shade(color, 1.35)) {
    if (this.simple) chamfer = 0;
    const at = (v) => add(center, add(add(mul(axes[0], v[0]), mul(axes[1], v[1])), mul(axes[2], v[2])));
    const dir = (v) => sub(at(v), center);
    const c = Math.min(chamfer, ...half.map((h) => h * 0.9));
    for (let a = 0; a < 3; a += 1) {
      const [b, d] = [(a + 1) % 3, (a + 2) % 3];
      for (const s of [-1, 1]) {
        const mk = (x, y) => { const v = []; v[a] = s * half[a]; v[b] = x * (half[b] - c); v[d] = y * (half[d] - c); return at(v); };
        const o = [0, 0, 0]; o[a] = s;
        this.face([mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1)], color, dir(o));
        for (const t of [-1, 1]) {
          const e = (x, onA) => { const v = []; v[a] = s * (half[a] - (onA ? 0 : c)); v[b] = t * (half[b] - (onA ? c : 0)); v[d] = x * (half[d] - c); return at(v); };
          const eo = [0, 0, 0]; eo[a] = s; eo[b] = t;
          this.face([e(-1, true), e(1, true), e(1, false), e(-1, false)], edgeColor, dir(eo));
        }
      }
    }
    for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
      const h = half;
      this.face([at([x * h[0], y * (h[1] - c), z * (h[2] - c)]), at([x * (h[0] - c), y * h[1], z * (h[2] - c)]), at([x * (h[0] - c), y * (h[1] - c), z * h[2]])], edgeColor, dir([x, y, z]));
    }
  }

  sphere(center, r, color, segments = 12, stacks = 7) {
    const segs = this.count(segments, 6), rings = this.count(stacks, 4);
    const radii = Array.isArray(r) ? r : [r, r, r];
    const at = (i, j) => { const a = (i / segs) * 2 * Math.PI, b = (j / rings) * Math.PI; return add(center, [radii[0] * Math.sin(b) * Math.cos(a), radii[1] * Math.cos(b), radii[2] * Math.sin(b) * Math.sin(a)]); };
    for (let j = 0; j < rings; j += 1) for (let i = 0; i < segs; i += 1) {
      const q = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      const pts = j === 0 ? [q[0], q[2], q[3]] : j === rings - 1 ? [q[0], q[1], q[2]] : q;
      this.face(pts, color, sub(mul(add(q[0], q[2]), 0.5), center));
    }
  }

  /** Lathe around `axis`: profile rows [height, radius, color]; each band uses its first row's color. */
  lathe(center, axis, profile, segments = 16) {
    const segs = this.count(segments, this.detail < 0.3 ? 5 : 6);
    const w = norm(axis);
    const u = norm(cross(Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], w));
    const v = cross(w, u);
    const at = (row, i) => { const a = (i / segs) * 2 * Math.PI; return add(add(center, mul(w, row[0])), add(mul(u, Math.cos(a) * row[1]), mul(v, Math.sin(a) * row[1]))); };
    for (let k = 0; k + 1 < profile.length; k += 1) {
      const [p, q] = [profile[k], profile[k + 1]];
      // Outward side of a band when the profile is listed base -> tip on the outer wall.
      const dh = q[0] - p[0], dr = q[1] - p[1];
      for (let i = 0; i < segs; i += 1) {
        const a = ((i + 0.5) / segs) * 2 * Math.PI;
        const out = add(mul(add(mul(u, Math.cos(a)), mul(v, Math.sin(a))), dh), mul(w, -dr));
        const pts = [at(p, i), at(p, i + 1), at(q, i + 1), at(q, i)];
        this.face(q[1] < 1e-6 ? pts.slice(0, 3) : p[1] < 1e-6 ? [pts[0], pts[2], pts[3]] : pts, p[2], out);
      }
    }
  }

  /** Flat plate from a convex 2D outline in the plane (origin, u, v), thickness along n, beveled front and back. */
  plate(origin, u, v, outline, thick, bevel, color, edge = shade(color, 1.35)) {
    const n = norm(cross(u, v));
    const c = outline.reduce((s, p) => [s[0] + p[0] / outline.length, s[1] + p[1] / outline.length], [0, 0]);
    const at = (p, inset, h) => {
      const d = [p[0] - c[0], p[1] - c[1]], l = Math.hypot(...d) || 1, k = (l - inset) / l;
      return add(add(origin, add(mul(u, c[0] + d[0] * k), mul(v, c[1] + d[1] * k))), mul(n, h));
    };
    for (const s of [1, -1]) this.face(outline.map((p) => at(p, bevel, (s * thick) / 2)), color, mul(n, s));
    outline.forEach((p, i) => {
      const q = outline[(i + 1) % outline.length];
      const mid = add(mul(u, (p[0] + q[0]) / 2 - c[0]), mul(v, (p[1] + q[1]) / 2 - c[1]));
      const h = thick / 2 - Math.min(bevel, thick * 0.45);
      this.face([at(p, 0, -h), at(q, 0, -h), at(q, 0, h), at(p, 0, h)], edge, mid);
      for (const s of [1, -1]) this.face([at(p, 0, s * h), at(q, 0, s * h), at(q, bevel, (s * thick) / 2), at(p, bevel, (s * thick) / 2)], edge, add(mid, mul(n, s * 0.05)));
    });
  }

  /** Closed tube over the full surface `S` between t0 and t1. */
  skin(S, t0, t1, color, { segs: segments = 18, rows: rowCount = 8, caps = true, off = 0 } = {}) {
    const segs = this.count(segments, 10), rows = this.count(rowCount, 3);
    if (this.simple) off -= 0.016; // sink the undersuit so coarse armor plates never dip below it
    const at = (i, j) => S.point((i / segs) * 360, lerp(t0, t1, j / rows), off);
    const pick = typeof color === 'function' ? color : () => color;
    for (let j = 0; j < rows; j += 1) for (let i = 0; i < segs; i += 1) {
      const u = ((i + 0.5) / segs) * 360, t = lerp(t0, t1, (j + 0.5) / rows);
      this.face([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], pick(u, t), S.outward(u, t));
    }
    if (caps) for (const [j, s] of [[0, -1], [rows, 1]]) this.face(Array.from({ length: segs }, (_, i) => at(i, j)), pick(0, j ? t1 : t0), mul(S.D, s));
  }

  /**
   * Armor plate wrapped on surface `S`. corners = [[u,t] x4] in order (a, b, c, d) around the quad.
   * `lift` is the plate height, `bevel` the fraction of the quad used by the rounded edge.
   */
  wrap(S, corners, lift, color, { nu: columns = 5, nt: lines = 4, bevel = 0.07, edge = shade(color, 1.4), base = -0.004, wall = shade(color, 0.3) } = {}) {
    const [a, b, c, d] = corners;
    const nu = this.count(columns, 1), nt = this.count(lines, 1);
    const uv = (s, r) => [0, 1].map((k) => lerp(lerp(a[k], b[k], s), lerp(d[k], c[k], s), r));
    const steps = this.simple ? (n) => [[0, base], ...Array.from({ length: n + 1 }, (_, i) => [i / n, lift]), [1, base]] : (n) => [[0, base], [0, lift * 0.55], ...Array.from({ length: n + 1 }, (_, i) => [lerp(bevel, 1 - bevel, i / n), lift]), [1, lift * 0.55], [1, base]];
    const su = steps(nu), st = steps(nt);
    const at = (i, j) => { const [u, t] = uv(su[i][0], st[j][0]); return S.point(u, t, Math.min(su[i][1], st[j][1])); };
    const mid = S.point(...uv(0.5, 0.5), 0);
    for (let j = 0; j + 1 < st.length; j += 1) for (let i = 0; i + 1 < su.length; i += 1) {
      const pts = [at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)];
      const rimU = i === 0 || i + 2 === su.length, rimT = j === 0 || j + 2 === st.length;
      if (rimU && rimT) continue;
      const [u, t] = uv((su[i][0] + su[i + 1][0]) / 2, (st[j][0] + st[j + 1][0]) / 2);
      if (rimU || rimT) { // vertical wall: outward = away from the plate middle
        const m = mul(add(pts[0], pts[2]), 0.5), n = S.outward(u, t), r = sub(m, mid);
        this.face(pts, wall, sub(r, mul(n, dot(r, n))));
      } else {
        const isEdge = !this.simple && (i === 1 || i + 3 === su.length || j === 1 || j + 3 === st.length);
        this.face(pts, isEdge ? edge : color, S.outward(u, t));
      }
    }
  }

  /** Triangulate + smooth. Returns flat arrays ready for GLB accessors. */
  bake(jointIndex, creaseDeg = 38) {
    const key = (p, part) => `${part}|${p.map((v) => Math.round(v * 1e5)).join(',')}`;
    const at = new Map();
    for (const f of this.faces) for (const p of f.pts) { const k = key(p, f.part); if (!at.has(k)) at.set(k, []); at.get(k).push(f); }
    const crease = Math.cos(creaseDeg * RAD);
    const out = { pos: [], nor: [], tan: [], col: [], joints: [], weights: [], idx: [] };
    const cache = new Map();
    for (const f of this.faces) {
      const ids = f.pts.map((p) => {
        const k0 = key(p, f.part);
        let n = [0, 0, 0];
        for (const g of at.get(k0)) if (dot(g.n, f.n) >= crease) n = add(n, g.n);
        n = norm(n);
        const k = `${k0}|${n.map((v) => v.toFixed(3))}|${f.color.map((v) => v.toFixed(4))}`;
        if (cache.has(k)) return cache.get(k);
        const id = out.pos.length;
        cache.set(k, id);
        out.pos.push(p); out.nor.push(n); out.col.push([...f.color, 1]);
        const t = norm(cross(Math.abs(n[1]) > 0.95 ? [1, 0, 0] : [0, 1, 0], n));
        out.tan.push([...t, 1]);
        const w = (typeof f.bone === 'string' ? [[f.bone, 1]] : f.bone(p)).filter(([, x]) => x > 1e-4);
        const sum = w.reduce((s, [, x]) => s + x, 0);
        const j4 = [0, 0, 0, 0], w4 = [0, 0, 0, 0];
        w.slice(0, 4).forEach(([b, x], i) => { if (!jointIndex.has(b)) throw new Error(`unknown bone ${b}`); j4[i] = jointIndex.get(b); w4[i] = x / sum; });
        out.joints.push(j4); out.weights.push(w4);
        return id;
      });
      for (let i = 1; i + 1 < ids.length; i += 1) if (ids[0] !== ids[i] && ids[i] !== ids[i + 1] && ids[0] !== ids[i + 1]) out.idx.push(ids[0], ids[i], ids[i + 1]);
    }
    return out;
  }
}

/**
 * Superelliptic tube: axis `D` from `A`, front `F` (u = 0), side `R` (u = 90).
 * stations: [t, rSide, rFront, rBack, exponent = 2, frontShift = 0], smoothly interpolated.
 */
export class Surface {
  constructor(A, D, F, R, stations) { Object.assign(this, { A, D, F, R, stations }); }

  sample(t) {
    const s = this.stations;
    if (t <= s[0][0]) return s[0];
    if (t >= s[s.length - 1][0]) return s[s.length - 1];
    let i = 0;
    while (t > s[i + 1][0]) i += 1;
    const h = s[i + 1][0] - s[i][0], x = (t - s[i][0]) / h;
    const get = (k, c) => s[Math.max(0, Math.min(s.length - 1, k))][c] ?? (c === 4 ? 2 : 0);
    const slope = (k, c) => {
      if (k <= 0 || k >= s.length - 1) return 0;
      const l = (get(k, c) - get(k - 1, c)) / (s[k][0] - s[k - 1][0]), r = (get(k + 1, c) - get(k, c)) / (s[k + 1][0] - s[k][0]);
      return l * r <= 0 ? 0 : (2 * l * r) / (l + r); // monotone cubic: no overshoot between stations
    };
    const out = [t];
    for (let c = 1; c < 6; c += 1) {
      const p0 = get(i, c), p1 = get(i + 1, c), m0 = slope(i, c) * h, m1 = slope(i + 1, c) * h;
      out[c] = (2 * x ** 3 - 3 * x ** 2 + 1) * p0 + (x ** 3 - 2 * x ** 2 + x) * m0 + (-2 * x ** 3 + 3 * x ** 2) * p1 + (x ** 3 - x ** 2) * m1;
    }
    return out;
  }

  raw(u, t) {
    const [, rs, rf, rb, e = 2, shift = 0] = this.sample(t);
    const s = Math.sin(u * RAD), c = Math.cos(u * RAD), p = 2 / e;
    const x = Math.sign(s) * Math.abs(s) ** p * rs, z = Math.sign(c) * Math.abs(c) ** p * (c >= 0 ? rf : rb) + shift;
    return add(add(this.A, mul(this.D, t)), add(mul(this.R, x), mul(this.F, z)));
  }

  outward(u, t) {
    const du = sub(this.raw(u + 1, t), this.raw(u - 1, t)), dt = sub(this.raw(u, t + 1e-3), this.raw(u, t - 1e-3));
    const radial = add(mul(this.R, Math.sin(u * RAD)), mul(this.F, Math.cos(u * RAD)));
    let n = cross(du, dt);
    if (Math.hypot(...n) < 1e-12) return radial;
    n = norm(n);
    return dot(n, radial) < 0 ? mul(n, -1) : n;
  }

  point(u, t, off = 0) { return off ? add(this.raw(u, t), mul(this.outward(u, t), off)) : this.raw(u, t); }
}
