shader_type canvas_item;
// The M map: a torn sheet of parchment on the screen, with the baked ink of the island (ChartInk) lying on it.

uniform sampler2D ink : filter_linear_mipmap, repeat_disable;
uniform sampler2D grain : filter_linear_mipmap, repeat_enable;
uniform vec2 centre = vec2(0.0);
uniform float span = 1600.0;
uniform float aspect = 1.0;
uniform float inked = 0.0;
const float WORLD = 1600.0;

void fragment() {
	vec2 screen = UV * vec2(aspect, 1.0);
	float coarse = texture(grain, screen * 0.9).r;
	float fine = texture(grain, screen * 4.3 + 0.37).r;
	float fibre = texture(grain, screen * vec2(14.0, 3.0)).r;

	// Distance into the sheet, with a torn outline.
	vec2 inset = min(UV, 1.0 - UV) * vec2(aspect, 1.0) - vec2(0.022);
	float torn = min(inset.x, inset.y) + (texture(grain, screen * 2.1).r - 0.5) * 0.03 + (fine - 0.5) * 0.012;

	vec3 paper = mix(vec3(0.79, 0.66, 0.44), vec3(0.89, 0.79, 0.57), smoothstep(0.2, 0.8, coarse));
	paper *= 0.93 + 0.1 * fine + 0.05 * fibre;
	paper = mix(paper, paper * vec3(0.8, 0.68, 0.5), smoothstep(0.62, 0.85, texture(grain, screen * 1.7 + 0.11).r) * 0.25);

	vec2 at = centre + (UV - 0.5) * vec2(span * aspect, span);
	vec2 uv = at / WORLD + 0.5;
	// Outside the baked square there is only open sea.
	vec2 in_square = step(vec2(0.0), uv) * step(uv, vec2(1.0));
	vec4 mark = mix(vec4(0.16, 0.25, 0.3, 0.24), texture(ink, uv), in_square.x * in_square.y);
	paper = mix(paper, mark.rgb, mark.a * inked * (0.85 + 0.3 * fine));

	paper *= mix(0.55, 1.0, smoothstep(0.0, 0.09, torn));
	vec3 table = vec3(0.035, 0.028, 0.022) * (0.8 + 0.4 * fine);
	float sheet = smoothstep(0.0, 0.0025, torn);
	float shadow = smoothstep(-0.02, 0.0, torn) * 0.6;
	COLOR = vec4(mix(table * (1.0 - shadow), paper, sheet), 1.0);
}
