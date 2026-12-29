shader_type canvas_item;
// The M map: the real height field of this run, lit from the north-west, with contours, shore and moving water.

uniform sampler2D height_map : filter_linear, repeat_disable;
uniform sampler2D biome_map : filter_linear, repeat_disable;
uniform sampler2D grain : filter_linear_mipmap, repeat_enable;
uniform vec2 centre = vec2(0.0);
uniform float span = 1600.0;
uniform float aspect = 1.0;
uniform float res = 257.0;
const float WORLD = 1600.0;
const float SEA = -2.0;

vec2 cell(vec2 at) {
	return ((at / WORLD + 0.5) * (res - 1.0) + 0.5) / res;
}

// Cubic B-spline in four samples: zooming in shows no facets.
float ground(vec2 at) {
	vec2 t = (at / WORLD + 0.5) * (res - 1.0);
	vec2 i = floor(t);
	vec2 f = t - i;
	vec2 g = 1.0 - f;
	vec2 w0 = g * g * g / 6.0;
	vec2 w1 = 2.0 / 3.0 - f * f * (2.0 - f) * 0.5;
	vec2 w3 = f * f * f / 6.0;
	vec2 w2 = 1.0 - w0 - w1 - w3;
	vec2 a = w0 + w1;
	vec2 b = w2 + w3;
	vec2 p = (i + 0.5 - 1.0 + w1 / a) / res;
	vec2 q = (i + 0.5 + 1.0 + w3 / b) / res;
	return a.y * (a.x * texture(height_map, p).r + b.x * texture(height_map, vec2(q.x, p.y)).r) + b.y * (a.x * texture(height_map, vec2(p.x, q.y)).r + b.x * texture(height_map, q).r);
}

void fragment() {
	vec2 at = centre + (UV - 0.5) * vec2(span * aspect, span);
	float n = texture(grain, at / 260.0).r;
	float fine = texture(grain, at / 60.0).r;
	float h = ground(at) + (fine - 0.5) * 1.2;
	float e = max(5.0, span / 260.0);
	vec3 normal = normalize(vec3(ground(at - vec2(e, 0.0)) - ground(at + vec2(e, 0.0)), 2.2 * e, ground(at - vec2(0.0, e)) - ground(at + vec2(0.0, e))));
	float light = clamp(dot(normal, normalize(vec3(-0.6, 0.75, -0.55))), 0.0, 1.0);
	float pixel = span / 900.0;

	vec4 share = texture(biome_map, cell(at + (n - 0.5) * 26.0));
	share = pow(share, vec4(2.0));
	share /= max(0.001, dot(share, vec4(1.0)));
	vec3 low = share.r * vec3(0.30, 0.42, 0.19) + share.g * vec3(0.47, 0.29, 0.19) + share.b * vec3(0.33, 0.40, 0.58) + share.a * vec3(0.27, 0.13, 0.14);
	vec3 high = share.r * vec3(0.56, 0.62, 0.35) + share.g * vec3(0.72, 0.53, 0.38) + share.b * vec3(0.80, 0.86, 0.97) + share.a * vec3(0.50, 0.25, 0.20);
	vec3 land = mix(low, high, clamp(h / 62.0, 0.0, 1.0));
	land *= 0.86 + 0.28 * mix(n, fine, 0.4);
	land *= mix(0.42, 1.32, light);
	land += share.a * vec3(0.9, 0.28, 0.08) * smoothstep(0.64, 0.72, n) * smoothstep(20.0, 2.0, h) * 0.55;
	float line = abs(fract(h / 10.0 - 0.5) - 0.5) / max(0.0001, fwidth(h / 10.0));
	land = mix(land, land * 0.62, (1.0 - smoothstep(0.4, 1.4, line)) * 0.12);
	land = mix(land, vec3(0.80, 0.72, 0.52) * mix(0.7, 1.1, light), smoothstep(1.6, -1.2, h) * 0.85);

	float depth = clamp((SEA - h) / 14.0, 0.0, 1.0);
	vec3 sea = mix(vec3(0.20, 0.50, 0.55), vec3(0.045, 0.13, 0.21), smoothstep(0.0, 0.85, depth));
	sea *= 0.93 + 0.16 * n;
	float wave = sin(depth * 34.0 + TIME * 1.1 + n * 5.0);
	sea += vec3(0.55, 0.75, 0.75) * smoothstep(0.86, 1.0, wave) * smoothstep(0.75, 0.05, depth) * 0.32;

	float shore = h - SEA;
	float edge = max(fwidth(shore), 0.0001);
	vec3 c = mix(sea, land, smoothstep(-0.6, 0.6, shore / edge));
	c = mix(c, vec3(0.05, 0.07, 0.09), (1.0 - smoothstep(0.7, 2.0, abs(shore) / edge)) * 0.75);
	// Quiet ground: the marks on top are what counts.
	c = mix(vec3(dot(c, vec3(0.3, 0.59, 0.11))), c, 0.72) * 0.82;
	vec2 rim = UV - 0.5;
	c *= 1.0 - 0.55 * smoothstep(0.32, 0.72, length(rim));
	COLOR = vec4(c, 1.0);
}
