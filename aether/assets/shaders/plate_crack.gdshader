shader_type spatial;
render_mode unshaded, blend_mix, cull_back, depth_draw_never, shadows_disabled;

// Cracks laid over an armour plate; they widen and begin to glow as `damage` rises.
instance uniform float damage = 0.0;
uniform vec4 heat : source_color = vec4(1.0, 0.45, 0.1, 1.0);
// Cells per mesh unit; set from the plate's size, since models come in very different units.
instance uniform float grain = 2.0;
varying vec3 local;

vec3 hash3(vec3 p) {
	p = vec3(dot(p, vec3(127.1, 311.7, 74.7)), dot(p, vec3(269.5, 183.3, 246.1)), dot(p, vec3(113.5, 271.9, 124.6)));
	return fract(sin(p) * 43758.5453);
}

// Distance between the nearest two cell points: zero along the cell borders, which are the cracks.
float border(vec3 p) {
	vec3 cell = floor(p);
	float a = 9.0;
	float b = 9.0;
	for (int x = -1; x <= 1; x++) for (int y = -1; y <= 1; y++) for (int z = -1; z <= 1; z++) {
		vec3 c = cell + vec3(float(x), float(y), float(z));
		float d = distance(p, c + hash3(c));
		if (d < a) { b = a; a = d; } else if (d < b) { b = d; }
	}
	return b - a;
}

void vertex() {
	local = VERTEX;
	VERTEX += NORMAL * 0.012 / grain;
}

void fragment() {
	if (damage < 0.05) { discard; }
	float line = 1.0 - smoothstep(0.0, 0.03 + 0.12 * damage, border(local * grain));
	float spread = step(hash3(floor(local * grain)).x, damage * 1.3);
	ALBEDO = mix(vec3(0.02), heat.rgb * 2.5, smoothstep(0.45, 1.0, damage));
	ALPHA = line * spread;
}
