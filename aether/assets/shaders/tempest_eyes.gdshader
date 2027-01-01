shader_type spatial;
render_mode blend_add, unshaded, cull_disabled, depth_draw_never, shadows_disabled, fog_disabled;
// Tempest's eyes, drawn as additive overlays on the eyeballs (part 0), a soft halo that only appears when blazing
// (part 1) and tiny crackling wisps that trail from the outer corners in Odinforce (part 2). One shader, three
// meshes, all driven by `energy` (rest 1.1 / Odinforce 6.0) and `blaze` (0 rest .. 1 Odinforce).

uniform int part : hint_range(0, 2) = 0;
uniform float energy = 1.1;
uniform float blaze : hint_range(0.0, 1.0) = 0.0;
uniform vec4 core_color : source_color = vec4(0.95, 0.98, 1.0, 1.0);
uniform vec4 edge_color : source_color = vec4(0.34, 0.66, 1.0, 1.0);
uniform vec4 halo_color : source_color = vec4(0.36, 0.66, 1.0, 1.0);

float hash12(vec2 p) {
	vec3 p3 = fract(vec3(p.xyx) * 0.1031);
	p3 += dot(p3, p3.yzx + 33.33);
	return fract((p3.x + p3.y) * p3.z);
}

float noise2(vec2 p) {
	vec2 i = floor(p);
	vec2 f = fract(p);
	f = f * f * (3.0 - 2.0 * f);
	return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x), mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}

void fragment() {
	vec2 q = UV * 2.0 - 1.0;
	if (part == 0) {
		// Almond: pointed at the corners, a narrow slit like the eye it sits on.
		float ax = abs(q.x) / 0.86;
		float half_h = pow(max(1.0 - ax * ax, 0.0), 0.58) * 0.44;
		float e = abs(q.y) / max(half_h, 0.001);
		float inside = (1.0 - smoothstep(0.84, 1.02, e)) * (1.0 - smoothstep(0.94, 1.0, ax));
		// White-hot core sinking into a blue-white rim.
		float r = length(vec2(q.x / 0.82, q.y / max(half_h, 0.05)));
		float core = smoothstep(0.58, 0.05, r);
		vec3 col = mix(edge_color.rgb * 0.95, core_color.rgb, core);
		col = mix(col, edge_color.rgb * 0.62, smoothstep(0.55, 1.0, e));
		float ember = 0.92 + 0.08 * sin(TIME * (2.4 + 6.0 * blaze) + q.x * 4.0);
		float hot = 1.0 + 0.30 * blaze;
		ALBEDO = col * energy * hot * ember;
		ALPHA = inside * mix(0.78, 1.0, blaze);
	} else if (part == 1) {
		float r = length(q);
		float halo = pow(clamp(1.0 - r, 0.0, 1.0), 2.6);
		float show = smoothstep(0.12, 0.80, blaze);
		float breathe = 0.88 + 0.12 * sin(TIME * 5.0);
		ALBEDO = halo_color.rgb * energy * (0.05 + 0.38 * blaze) * halo * breathe;
		ALPHA = clamp(halo * show * 0.85, 0.0, 1.0);
	} else {
		// Wisps: three jagged filaments running along V (0 at the eye corner, 1 at the tip).
		float y = UV.y;
		float env = smoothstep(0.0, 0.10, y) * (1.0 - smoothstep(0.46, 1.0, y));
		float flick = 0.55 + 0.45 * step(0.30, hash12(vec2(floor(TIME * 17.0), 5.3)));
		float a = 0.0;
		for (int i = 0; i < 3; i++) {
			float fi = float(i);
			float seed = fi * 7.31 + 2.0;
			float wob = (noise2(vec2(y * 7.0 - TIME * 11.0, seed)) - 0.5) * 0.85;
			float cx = 0.5 + wob * y + (fi - 1.0) * 0.20 * y;
			float d = abs(UV.x - cx);
			a += smoothstep(0.060, 0.0, d) * (0.55 + 0.45 * flick);
		}
		a = min(a, 1.5) * env;
		float show = smoothstep(0.30, 0.85, blaze);
		vec3 col = mix(edge_color.rgb, core_color.rgb, clamp(a - 0.45, 0.0, 1.0));
		ALBEDO = col * energy * (0.12 + 0.30 * blaze) * a;
		ALPHA = clamp(a * 0.55, 0.0, 1.0) * show;
	}
}
