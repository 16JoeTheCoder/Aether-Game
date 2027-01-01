shader_type spatial;
// Everything that glows round Petrel: jets, pulses, hard light, the nova and the Unibeam. All meshes are one unit tall
// along Y (or a unit ball); `v` runs from 0 at the bottom to 1 at the top.
render_mode unshaded, blend_add, depth_draw_never, cull_disabled, shadows_disabled, fog_disabled;

uniform vec3 tint : source_color = vec3(0.35, 0.78, 1.0);
uniform vec3 core : source_color = vec3(0.95, 0.99, 1.0);
uniform float power = 3.0;
uniform float alpha : hint_range(0.0, 1.0) = 1.0;
// Above zero the middle burns and the edge is soft (flame, beam). Below zero only the rim shows (shield, shell).
uniform float edge = 2.0;
// How much is gone at the bottom and at the top.
uniform float fade_low : hint_range(0.0, 1.0) = 0.0;
uniform float fade_high : hint_range(0.0, 1.0) = 0.0;
// Streaks that run along the mesh, and how fast.
uniform float streak : hint_range(0.0, 1.0) = 0.0;
uniform float flow = 6.0;
// Hard light: a faint grid of cells.
uniform float cells = 0.0;
// A long thing (jet, bolt, beam): its middle burns from wherever it is looked at, also nearly end on.
uniform bool rod = false;

varying float v;
varying vec3 at;

float hash(vec2 p) {
	p = fract(p * vec2(123.34, 456.21));
	p += dot(p, p + 45.32);
	return fract(p.x * p.y);
}

float noise(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}

void vertex() {
	v = VERTEX.y + 0.5;
	at = VERTEX;
}

void fragment() {
	vec3 eye = VIEW;
	if (rod) {
		vec3 axis = normalize((VIEW_MATRIX * MODEL_MATRIX * vec4(0.0, 1.0, 0.0, 0.0)).xyz);
		eye = normalize(eye - axis * dot(eye, axis) + vec3(0.0001));
	}
	float facing = clamp(abs(dot(normalize(NORMAL), eye)), 0.0, 1.0);
	float body = edge >= 0.0 ? pow(facing, edge) : pow(1.0 - facing, -edge);
	float shade = body * mix(1.0, smoothstep(0.0, 1.0, v), fade_low) * mix(1.0, smoothstep(1.0, 0.0, v), fade_high);
	float around = atan(at.x, at.z) * 2.2;
	float run = noise(vec2(around, v * 5.0 + TIME * flow));
	shade *= mix(1.0, 0.35 + 1.3 * run * run, streak);
	if (cells > 0.0) {
		vec2 g = vec2(atan(at.x, at.z) * 1.91, v * 2.2) * cells;
		vec2 a = abs(fract(vec2(g.x + 0.5 * mod(floor(g.y), 2.0), g.y)) - 0.5);
		float line = smoothstep(0.40, 0.49, max(a.x, a.y));
		shade += (0.5 * line + 0.05) * (0.4 + 0.6 * body) * mix(1.0, 1.0 - v, fade_high);
	}
	float hot = smoothstep(0.55, 1.0, shade);
	ALBEDO = mix(tint, core, hot) * power * shade * alpha;
}
