shader_type spatial;
render_mode blend_mix, depth_draw_never, cull_back;
// Laid over a hero who has been through it: soot, dents and ember edges by doneness,
// and the patched long-johns, bare skin and striped socks where a plate is gone.

#include "surface_detail.gdshaderinc"

uniform float soot : hint_range(0.0, 1.0) = 0.0;
uniform float dents : hint_range(0.0, 1.0) = 0.0;
uniform float ember : hint_range(0.0, 1.0) = 0.0;
// Bits of CookedLedger.Plate.
uniform int bare_mask = 0;
// Plates that are cracked but still on: drawn here for those that are part of the modelled suit.
uniform int crack_mask = 0;
uniform vec3 skin_color : source_color = vec3(0.92, 0.66, 0.5);
uniform vec3 cloth_color : source_color = vec3(0.93, 0.9, 0.82);
uniform vec3 stripe_color : source_color = vec3(0.82, 0.16, 0.14);
uniform vec3 patch_color : source_color = vec3(0.35, 0.6, 0.85);

// A face starts here: it only ever gets a few smudges and stays a face.
uniform float face_from = 9.0;

// The body is painted by rest position; bolted-on gear only gets the soot.
instance uniform bool body = false;

varying vec3 rest;

void vertex() {
	rest = body ? CUSTOM0.xyz : VERTEX;
}

float square(vec2 p, vec2 centre, float half_size) {
	vec2 d = abs(p - centre);
	return step(max(d.x, d.y), half_size);
}

void fragment() {
	vec3 col = vec3(0.0);
	float a = 0.0;
	float rough = 0.85;
	vec3 glow = vec3(0.0);
	bool skin = body && rest.y > face_from;
	if (body && bare_mask != 0) {
		float ax = abs(rest.x);
		float stripes = step(0.5, fract(rest.y * 14.0));
		if ((bare_mask & 2) != 0 && ax < 0.21 && rest.y > 1.06 && rest.y < 1.43) {
			col = mix(cloth_color, stripe_color, stripes);
			a = 1.0;
		}
		if ((bare_mask & 16) != 0 && ax < 0.17 && rest.y > 1.04 && rest.y < 1.44 && rest.z < -0.02) {
			float seam = max(abs(rest.x), abs(rest.y - 1.24));
			col = (seam > 0.11 && seam < 0.135 && fract((rest.x + rest.y) * 30.0) > 0.5) ? vec3(0.08) : patch_color;
			a = seam < 0.135 ? 1.0 : a;
		}
		if ((bare_mask & 4) != 0 && ax >= 0.17 && ax < 0.36 && rest.y > 1.27) {
			skin = true;
			col = skin_color;
			a = 1.0;
		}
		if ((bare_mask & 8) != 0 && ax > 0.47 && rest.y > 0.8) {
			skin = true;
			col = skin_color;
			a = 1.0;
		}
		if ((bare_mask & 32) != 0 && rest.y < 0.48) {
			// Striped socks, with a toe poking out of one.
			col = mix(cloth_color, stripe_color, step(0.5, fract(rest.y * 11.0)));
			if (rest.y < 0.1 && rest.z > 0.11 && rest.x > 0.0) {
				col = skin_color;
			}
			a = 1.0;
		}
	}
	if (body && crack_mask != 0) {
		bool head_hit = (crack_mask & 1) != 0 && rest.y > 1.56;
		bool chest_hit = (crack_mask & 2) != 0 && abs(rest.x) < 0.2 && rest.y > 1.08 && rest.y < 1.43 && rest.z > 0.0;
		if ((head_hit || chest_hit) && abs(value_noise(rest * 15.0) - 0.5) < 0.028) {
			col = vec3(0.02);
			a = 0.95;
		}
	}
	if (soot > 0.0) {
		float blot = fbm3(rest * 8.0);
		float fine = value_noise(rest * 55.0);
		float edge = 0.78 - (skin ? min(soot, 0.4) : soot) * 0.52;
		float cover = smoothstep(edge, edge + 0.14, blot + (fine - 0.5) * 0.12);
		float grime = skin ? 0.0 : soot * soot * 0.42;
		float dirt = clamp(cover * (0.35 + soot * 0.45) + grime, 0.0, skin ? 0.5 : 0.84);
		vec3 black = mix(vec3(0.055, 0.042, 0.032), vec3(0.015, 0.012, 0.012), soot);
		float dent = smoothstep(0.66, 0.72, value_noise(rest * 13.0 + 3.0)) * (skin ? 0.0 : dents);
		col = mix(col, black, a > 0.0 ? dirt * 0.8 : 1.0);
		a = max(a, dirt);
		col = mix(col, vec3(0.02), dent * 0.8);
		a = max(a, dent * 0.75);
		float rim_of_blot = smoothstep(edge - 0.02, edge + 0.04, blot) * (1.0 - smoothstep(edge + 0.04, edge + 0.1, blot));
		float crackle = step(0.62, value_noise(rest * 31.0));
		float hot = rim_of_blot * crackle * ember * (0.7 + 0.3 * sin(TIME * 5.0 + rest.y * 23.0));
		glow = vec3(1.0, 0.33, 0.04) * hot * 3.0;
		a = max(a, hot);
	}
	if (a < 0.01) {
		discard;
	}
	ALBEDO = col;
	ALPHA = a;
	ROUGHNESS = rough;
	SPECULAR = 0.15;
	EMISSION = glow;
}
