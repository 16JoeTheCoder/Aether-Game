#!/usr/bin/env node
// build_sky.mjs — Pair F3 (Sky) builder CLI.
//   node assets/tools/asset-pipeline/pairs/f3-sky/build_sky.mjs all
//   node assets/tools/asset-pipeline/pairs/f3-sky/build_sky.mjs rift_moon
//   node assets/tools/asset-pipeline/pairs/f3-sky/build_sky.mjs moon_eclipse
//   ... (any id in DEFS)
// Writes layer-1 intermediates (assets/models/pairs/f3-sky/<id>/) and the Godot deliverables
// (aether/assets/models/pairs/f3-sky/<id>/): <id>_lod0.glb, <id>_lod1.glb, <id>.tscn, <id>.json.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { emitSkyAsset, reportRow } from './lib_sky.mjs';
import { buildRiftMoon, buildMoonEclipse, buildRiftTear, buildAuroraArc, buildConstellationShards } from './build_moons.mjs';
import { buildCloudBank, buildCloudStorm, buildCloudLenticular } from './build_clouds.mjs';
import { buildFloatingIsle } from './build_isle.mjs';

const MOOD_NOTE = 'Palette is authored for golden → fractured → storm/cataclysm; check per-asset fit in SKY_OBJECTS.md.';

export const DEFS = {
  rift_moon: {
    rootName: 'RiftMoon', name: 'Rift Moon', role: 'moon', budget: 12000, lod1Budget: 3000, lodDist: 200,
    glowEmissive: [0.55, 0.9, 1.0], build: buildRiftMoon,
    meta: {
      usage_note: 'Hero far-sky moon orbited by a broken halo ring. Front (+Z) carries the glowing rift fissure, craters and shards; the far side is a cool, cratered dark hemisphere.',
      placement: { distance_m: [150, 420], scale: [0.8, 2.6], height_m: [120, 260], rotation_note: 'Face +Z toward the play area; slow Y spin optional (keep the fissure on the visible hemisphere).' },
      mood_palette: { best: ['golden', 'fractured', 'lowg', 'arcane', 'storm'], ok: ['cataclysm', 'blood', 'ash'], note: 'Ivory/lavender rock + cyan-violet fissure read against every zenith; the fissure glow is strongest against storm/cataclysm/arcane skies.' },
      silhouette_note: '10 m faceted lunar globe, diagonal glowing rift with drifting shards, crystals and a broken shard-halo ring.',
      lod_note: 'LOD0: 84x44 faceted displaced sphere + fissure ribbon, glow core, teeth, shards, crystals, halo. LOD1: 40x22 sphere, simplified ribbon/core, 3 shards, 2 crystals, 12 halo glints.',
      palette_note: MOOD_NOTE,
    },
  },
  moon_eclipse: {
    rootName: 'MoonEclipse', name: 'Moon Eclipse', role: 'eclipse', budget: 5000, lod1Budget: 2400, lodDist: 220,
    glowEmissive: [1.0, 0.74, 0.36], build: buildMoonEclipse,
    meta: {
      usage_note: 'Dramatic sky-event object: near-black relief moon disc eclipsing a blazing corona ring, diamond-ring flare on the lower-right limb, orbiting ember shards.',
      placement: { distance_m: [180, 460], scale: [0.9, 2.4], height_m: [140, 300], rotation_note: 'Face +Z toward the play area; the flare is authored at -38 deg (lower-right), matching the studio key light.' },
      mood_palette: { best: ['cataclysm', 'blood', 'fractured', 'storm'], ok: ['ash', 'golden', 'lowg', 'arcane'], note: 'Ember/gold corona + dark aubergine disc; strongest in the rift/escalation moods, still readable in golden (gold ring on blue).' },
      silhouette_note: '8 m dark disc rimmed by layered gold-to-coral corona rays, a melting-hot emissive ring + star flare, and a tilted orbit of ember shards.',
      lod_note: 'LOD0: 52-seg relief disc + 70 ray kites, 64-seg glow ring, 15 beads, 4 flares, 10 shards. LOD1: 20-seg disc, 26 rays, 28-seg ring, 6 beads, 1 flare, 5 shards.',
      palette_note: MOOD_NOTE,
    },
  },
  sky_rift_tear: {
    rootName: 'SkyRiftTear', name: 'Sky Rift Tear', role: 'rift', budget: 4000, lod1Budget: 1900, lodDist: 170,
    glowEmissive: [0.6, 0.92, 1.0], build: buildRiftTear,
    meta: {
      usage_note: 'The sky is breaking: a 15 m torn slit with peeled-back indigo lips, layered violet → cyan → white-hot core, branching cracks, orbiting torn shards, energy filaments and ribbon arcs.',
      placement: { distance_m: [100, 320], scale: [0.7, 2.2], height_m: [70, 220], rotation_note: 'Default tilt is -24 deg in the XY plane facing +Z; roll about Z freely for a vertical seam.' },
      mood_palette: { best: ['storm', 'cataclysm', 'arcane', 'fractured', 'blood'], ok: ['golden', 'lowg', 'ash'], note: 'Deep indigo lips and cyan/violet/white core; reads as an anomaly against every mood, brightest vs storm/arcane.' },
      silhouette_note: 'Elongated torn eye, canted 24 deg, peeling sky plates, 16 shards, 7 branch cracks, 6 ribbon arcs, 5 energy filaments.',
      lod_note: 'LOD0: 40-station layered lips/core, 16 shards, 7 branches, 6 arcs, 5 filaments. LOD1: 18-station lips/core, 6 shards, 3 arc ribbons, simplified glow core.',
      palette_note: MOOD_NOTE,
    },
  },
  sky_cloud_bank: {
    rootName: 'SkyCloudBank', name: 'Sky Cloud Bank', role: 'cloud', budget: 4500, lod1Budget: 2100, lodDist: 260,
    glowEmissive: null, build: buildCloudBank,
    meta: {
      usage_note: 'Fair-weather cumulus bank: three stacked billow towers on a flat shadowed shelf, with trailing wisps and small rim tufts. Pure vertex colour (no emissive).',
      placement: { distance_m: [80, 300], scale: [0.8, 2.8], height_m: [45, 160], rotation_note: 'Lit side is authored toward +X/+Y/+Z (upper-right-front); rotate so the lit crowns face the sun.' },
      mood_palette: { best: ['golden', 'lowg', 'fractured', 'blood'], ok: ['cataclysm', 'ash', 'arcane', 'storm'], note: 'Warm ivory crowns + lavender/peach undersides; under storm/arcane lighting it darkens naturally with the scene sun.' },
      silhouette_note: '26 m wide bank, 9 m tall: left tower, tall centre-right cumulus tower, low right shoulder; flat base shelf, trailing wisps, dimpled billows.',
      lod_note: 'LOD0: ~24 billow lobes (10x6) + wisps/tufts. LOD1: 11 lobes (5x3) + 4 wisps.',
      palette_note: MOOD_NOTE,
    },
  },
  sky_cloud_storm: {
    rootName: 'SkyCloudStorm', name: 'Sky Cloud Storm', role: 'cloud', budget: 5000, lod1Budget: 2400, lodDist: 280,
    glowEmissive: null, build: buildCloudStorm,
    meta: {
      usage_note: 'Cumulonimbus storm front: towering billow column, wide sheared anvil top with lit gold rim, dark ragged shelf base, scud puffs, rain shafts and a pale lightning ribbon. Pure vertex colour.',
      placement: { distance_m: [90, 340], scale: [0.8, 2.8], height_m: [55, 190], rotation_note: 'Lit rim is authored on +X/+Y (upper-right) and the anvil shears toward -X; turn it to face the gameplay view.' },
      mood_palette: { best: ['storm', 'cataclysm', 'blood', 'ash', 'arcane', 'fractured'], ok: ['golden', 'lowg'], note: 'Slate/indigo body with pale gold rim; in golden it reads as a distant thunderhead, in storm it nearly merges with the sky (intended).' },
      silhouette_note: '30 m wide, 16 m tall cumulonimbus: sheared anvil slab, billowing tower, dark shelf base, hanging rain curtains, jagged lightning ribbon.',
      lod_note: 'LOD0: ~34 billow lobes + anvil plates + shelf/scud + rain shafts + lightning. LOD1: 15 lobes, 4 rain shafts, 1 lightning bolt.',
      palette_note: MOOD_NOTE,
    },
  },
  sky_cloud_lenticular: {
    rootName: 'SkyCloudLenticular', name: 'Sky Cloud Lenticular', role: 'cloud', budget: 3000, lod1Budget: 1400, lodDist: 260,
    glowEmissive: null, build: buildCloudLenticular,
    meta: {
      usage_note: 'Stacked lenticular (saucer) cloud: 5 smooth lens lobes with faceted rims, stacked and offset in a rising stack, plus small side eddies. Pure vertex colour.',
      placement: { distance_m: [120, 380], scale: [0.8, 2.6], height_m: [90, 240], rotation_note: 'Stack rises along +Y and leans toward +X; front/back silhouettes are symmetric.' },
      mood_palette: { best: ['golden', 'fractured', 'lowg', 'arcane'], ok: ['storm', 'ash', 'blood', 'cataclysm'], note: 'Cream/gold crown, lavender-pink shadow underside: paints well in golden and arcane light.' },
      silhouette_note: 'Stack of 5 faceted lens discs (widest 13 m) leaning slightly, each with a bright rim ring and cool shadow belly, plus 4 side eddies.',
      lod_note: 'LOD0: 5 lenses at 18x6 with rim band + 4 eddies. LOD1: 3 lenses at 9x3.',
      palette_note: MOOD_NOTE,
    },
  },
  sky_floating_isle: {
    rootName: 'SkyFloatingIsle', name: 'Sky Floating Isle', role: 'island', budget: 8000, lod1Budget: 3600, lodDist: 130,
    glowEmissive: null, build: buildFloatingIsle,
    meta: {
      pivot: 'plateau top centre (y = 0): grass plateau ≈ y 0..0.35, rock keel/debris hang below to y ≈ -13, tree/shrine rise above',
      usage_note: 'Small floating sky island: grassy plateau with turf lip, stratified rock rim, jagged inverted keel with hanging spires and debris chains, wind-bent tree, ruined shrine with amber lantern, turquoise stream + waterfall on the front-right flank, crystal vein, orbiting stone chips and two mini islets.',
      placement: { distance_m: [35, 160], scale: [0.7, 2.4], height_m: [18, 90], rotation_note: 'Front (+Z) shows the waterfall and shrine; tree leans toward +X. Pivot sits on the plateau plane so you can place the walkable-looking top at the desired altitude.' },
      mood_palette: { best: ['golden', 'lowg', 'fractured', 'arcane'], ok: ['storm', 'cataclysm', 'blood', 'ash'], note: 'Warm sandstone + green plateau + turquoise water + amber lantern; holds up in storm/arcane thanks to the bright water and lantern accents.' },
      silhouette_note: '11 m plateau over a 9 m inverted rock keel with spires and dangling debris; wind-bent tree left-back, ruined shrine right-back, waterfall front-right, orbiting chips.',
      lod_note: 'LOD0: full plateau (5 rings x 28), strata, keel, spires, debris, tree (clumps + leaf blades), shrine, water, crystals, chips. LOD1: 14-seg plateau/strata, coarse keel, 3 spires, 4 tree clumps, simplified shrine, 2-strip fall, 4 chips.',
      palette_note: MOOD_NOTE,
    },
  },
  sky_aurora_arc: {
    rootName: 'SkyAuroraArc', name: 'Sky Aurora Arc', role: 'aurora', budget: 4000, lod1Budget: 1800, lodDist: 240,
    glowEmissive: [0.42, 0.95, 0.88], build: buildAuroraArc,
    meta: {
      usage_note: 'Aurora arc: a 24 m wide arch of five faceted light curtains (teal-mint → cyan → violet) with serrated hems, vertical ray fins, two emissive accent ribbons and drifting star glints.',
      placement: { distance_m: [110, 340], scale: [0.8, 2.6], height_m: [110, 260], rotation_note: 'Arch plane is XY facing +Z; the curtain hems hang toward the horizon when placed upright.' },
      mood_palette: { best: ['arcane', 'storm', 'lowg', 'cataclysm'], ok: ['golden', 'fractured', 'blood', 'ash'], note: 'Mint/cyan/violet curtains pop against dark storm/arcane skies and still read in golden as a high-altitude banner.' },
      silhouette_note: 'Rainbow-like arch of layered pleated curtains, bright emissive hems, icicle fringes and scattered glints.',
      lod_note: 'LOD0: 5 curtains x 30 arc stations x 3 tiers + ray fins + 2 glow ribbons + 14 glints. LOD1: 3 curtains x 14 stations, 1 glow ribbon, 6 glints.',
      palette_note: MOOD_NOTE,
    },
  },
  sky_constellation_shards: {
    rootName: 'SkyConstellationShards', name: 'Sky Constellation Shards', role: 'star', budget: 3000, lod1Budget: 1400, lodDist: 240,
    glowEmissive: [0.66, 0.88, 1.0], build: buildConstellationShards,
    meta: {
      usage_note: 'Constellation figure: 10 faceted star-crystals (gold/cyan/ivory facets) laid out as a winged sky-serpent constellation, linked by emissive filaments, sparkle crosses and dashed star-dust arcs around the central hero star.',
      placement: { distance_m: [140, 420], scale: [0.9, 2.8], height_m: [130, 280], rotation_note: 'Figure plane is XY facing +Z; mirrored/rolled freely to vary the sky.' },
      mood_palette: { best: ['arcane', 'storm', 'blood', 'lowg', 'fractured'], ok: ['golden', 'cataclysm', 'ash'], note: 'Ice-cyan filaments + gold/ivory stars: best against dark star-bearing moods (stars > 0: fractured 0.1, blood 0.5, lowg 0.8, cataclysm 0.25).' },
      silhouette_note: '14 m wide winged figure: 4 hero stars (elongated faceted gems), 6 minor stars, 10 filaments, 2 dashed orbit arcs, sparkle crosses.',
      lod_note: 'LOD0: 10 gems + cores, 10 filaments, 2 dashed arcs, 6 sparkle crosses, 12 dust shards. LOD1: 7 gems, 5 filaments, 1 arc, 2 crosses.',
      palette_note: MOOD_NOTE,
    },
  },
};

export async function run(which = 'all') {
  const ids = which === 'all' ? Object.keys(DEFS) : [which];
  for (const id of ids) {
    const d = DEFS[id];
    if (!d) throw new Error(`unknown asset '${id}'. known: ${Object.keys(DEFS).join(', ')}`);
    const r = await emitSkyAsset({
      id, rootName: d.rootName, name: d.name, kind: 'sky_prop', skyRole: d.role, build: d.build,
      meta: d.meta, budget: d.budget, lod1Budget: d.lod1Budget, lodDist: d.lodDist,
      generator: 'aether f3-sky', glowEmissive: d.glowEmissive,
    });
    reportRow(r);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  run(process.argv[2] ?? 'all').catch((e) => { console.error(e); process.exit(1); });
}
