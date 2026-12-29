// The one look every borrowed model shares: no black holes, no neon, cool shadows, warm lights, the same soft matte
// surface and the same thin rim. No outlines anywhere.
#include "surface_detail.gdshaderinc"

global uniform float night_share;

const float HOUSE_ROUGHNESS = 0.78;
const float HOUSE_SPECULAR = 0.2;
const float HOUSE_RIM = 0.2;

vec3 house_palette(vec3 c) {
	float l = max(dot(c, vec3(0.2126, 0.7152, 0.0722)), 0.0004);
	// Dark paint is lifted most, light paint hardly.
	float lifted = l + 0.055 * exp(-l * 9.0) + 0.16 * l * exp(-l * 5.0) * 2.0;
	c *= lifted / l;
	float top = max(c.r, max(c.g, c.b));
	float low = min(c.r, min(c.g, c.b));
	float sat = (top - low) / max(top, 0.0004);
	c = mix(vec3(lifted), c, 1.0 - 0.3 * smoothstep(0.7, 1.0, sat));
	return c * mix(vec3(0.95, 0.98, 1.08), vec3(1.05, 1.0, 0.94), smoothstep(0.02, 0.5, lifted));
}

// Faint brushwork fixed in the world, so a wall, a rock and a crate have the same grain at any scale.
vec3 house_grain(vec3 c, vec3 world, float amount) {
	float broad = value_noise(world * 0.9);
	float fine = value_noise(world * 7.0) * detail_fade(world, 7.0);
	return c * (1.0 + ((broad - 0.5) * 0.2 + (fine - 0.5) * 0.13) * amount);
}
