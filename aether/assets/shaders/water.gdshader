shader_type spatial;
render_mode cull_disabled, depth_draw_always;

uniform sampler2D ripple : hint_normal, repeat_enable, filter_linear_mipmap_anisotropic;
uniform sampler2D depth_tex : hint_depth_texture, filter_nearest;
uniform sampler2D screen_tex : hint_screen_texture, filter_linear_mipmap;
uniform vec3 shallow : source_color = vec3(0.16, 0.5, 0.5);
uniform vec3 deep : source_color = vec3(0.015, 0.08, 0.13);

varying vec3 world;

void vertex() {
	world = (MODEL_MATRIX * vec4(VERTEX, 1.0)).xyz;
}

void fragment() {
	vec2 p = world.xz;
	vec3 a = texture(ripple, p * 0.021 + TIME * vec2(0.012, 0.007)).xyz * 2.0 - 1.0;
	vec3 b = texture(ripple, p * 0.067 - TIME * vec2(0.02, -0.016)).xyz * 2.0 - 1.0;
	vec3 c = texture(ripple, p * 0.0045 + TIME * vec2(0.002, 0.003)).xyz * 2.0 - 1.0;
	float far = smoothstep(500.0, 60.0, length(VERTEX));
	vec3 n = normalize(vec3((a.x + b.x) * 0.24 * far + c.x * 0.16, 1.0, (a.y + b.y) * 0.24 * far + c.y * 0.16));
	NORMAL = normalize((VIEW_MATRIX * vec4(n, 0.0)).xyz) * (FRONT_FACING ? 1.0 : -1.0);

	float raw = texture(depth_tex, SCREEN_UV).r;
	vec4 behind = INV_PROJECTION_MATRIX * vec4(SCREEN_UV * 2.0 - 1.0, raw, 1.0);
	float thickness = max(0.0, VERTEX.z - behind.z / behind.w);
	vec2 bent = SCREEN_UV + n.xz * 0.05 * clamp(thickness * 0.4, 0.0, 1.0);
	vec3 bed = textureLod(screen_tex, bent, 0.0).rgb;
	float murk = 1.0 - exp(-thickness * 0.22);
	vec3 body = mix(shallow, deep, clamp(thickness * 0.07, 0.0, 1.0));
	float lap = sin(thickness * 5.0 - TIME * 1.8 + a.x * 5.0) * 0.5 + 0.5;
	float foam = smoothstep(1.5, 0.0, thickness) * smoothstep(0.35, 0.8, lap + b.x * 0.7 + 0.25);

	ALBEDO = mix(body * murk, vec3(0.9), foam * 0.8);
	EMISSION = bed * (1.0 - murk) * (1.0 - foam) * 0.9;
	ROUGHNESS = mix(0.06, 0.6, foam);
	METALLIC = 0.0;
	SPECULAR = 0.6;
}
