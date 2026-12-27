// Shared procedural surface detail. Nothing here samples a texture, so vertex-colored models get crisp
// detail at any distance and any scale.

float hash31(vec3 p) {
	p = fract(p * 0.1031);
	p += dot(p, p.zyx + 31.32);
	return fract((p.x + p.y) * p.z);
}

float value_noise(vec3 p) {
	vec3 i = floor(p);
	vec3 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(
		mix(mix(hash31(i), hash31(i + vec3(1, 0, 0)), f.x), mix(hash31(i + vec3(0, 1, 0)), hash31(i + vec3(1, 1, 0)), f.x), f.y),
		mix(mix(hash31(i + vec3(0, 0, 1)), hash31(i + vec3(1, 0, 1)), f.x), mix(hash31(i + vec3(0, 1, 1)), hash31(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

float fbm3(vec3 p) {
	return value_noise(p) * 0.55 + value_noise(p * 2.13 + 7.1) * 0.29 + value_noise(p * 4.37 + 3.7) * 0.16;
}

// Fades detail out before it gets smaller than a pixel.
float detail_fade(vec3 p, float frequency) {
	return 1.0 - smoothstep(0.35, 1.1, length(fwidth(p)) * frequency);
}

// Bump mapping from a height value alone (Mikkelsen). `view_pos` is VERTEX in fragment().
vec3 bump_normal(vec3 n, vec3 view_pos, float height, float strength) {
	vec3 dpdx = dFdx(view_pos);
	vec3 dpdy = dFdy(view_pos);
	vec3 r1 = cross(dpdy, n);
	vec3 r2 = cross(n, dpdx);
	float det = dot(dpdx, r1);
	vec3 grad = sign(det) * (dFdx(height) * r1 + dFdy(height) * r2);
	return normalize(abs(det) * n - strength * grad);
}
