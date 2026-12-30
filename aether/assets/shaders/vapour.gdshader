shader_type spatial;
render_mode unshaded, blend_mix, cull_disabled, depth_draw_never, shadows_disabled;

// The wet cloud round a flyer breaking the sound barrier: brightest at grazing angles, torn by noise.
instance uniform float fade = 0.0;
uniform vec4 colour : source_color = vec4(0.92, 0.96, 1.0, 0.75);
varying vec3 local;

float hash(vec3 p) { return fract(sin(dot(p, vec3(12.9, 78.2, 37.7))) * 43758.5); }

void vertex() { local = VERTEX; }

void fragment() {
	float edge = 1.0 - abs(dot(NORMAL, VIEW));
	float torn = 0.65 + 0.35 * hash(floor(local * 9.0));
	ALBEDO = colour.rgb;
	ALPHA = colour.a * fade * torn * (0.25 + 0.75 * edge * edge);
}
