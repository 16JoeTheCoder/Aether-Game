// wave2_registry.mjs — Wave 2 static-building descriptors shared by builders and the validator.
// Each entry follows the same footprint schema the Wave 1 recipes use (`blocks[0]`, `id`), so
// validate_homes.mjs can check Wave 2 assets with the identical rule set.
import { hex } from '../../gate/lib_gate.mjs';

const STABLE_PALETTE = {
  timber: hex('#5e4128'), timberDark: hex('#3f2c1b'), timberLight: hex('#7c5c38'), timberGrey: hex('#665c4e'),
  roofGrade: hex('#52332a'), roofTileDark: hex('#31201a'), roofTile: hex('#6e4433'),
  moss: hex('#4d543a'), mossLight: hex('#5c6244'),
  plasterTint: hex('#d6c8ac'), plasterDirty: hex('#c0af8f'), brickTint: hex('#93876f'),
  stone: [hex('#8d8679'), hex('#7b756a'), hex('#999184'), hex('#837c70'), hex('#6b665c')],
  clothRed: hex('#8a3a2c'), clothBlue: hex('#3f5e86'), clothCream: hex('#c9bb9a'),
  leather: hex('#5a3a26'), leatherDark: hex('#3a2618'),
};

const BATH_PALETTE = {
  timber: hex('#553a28'), timberDark: hex('#38261a'), timberLight: hex('#73553a'), timberGrey: hex('#61584c'),
  roofGrade: hex('#4a3a33'), roofTileDark: hex('#2d2420'), roofTile: hex('#63473c'),
  moss: hex('#4b533c'), mossLight: hex('#5a6146'),
  plasterTint: hex('#d9ceb8'), plasterDirty: hex('#c2b49a'), brickTint: hex('#9a8c7c'),
  stone: [hex('#8e877a'), hex('#7d766a'), hex('#9b9488'), hex('#857e72'), hex('#6c665c')],
  copper: hex('#8a5a3a'), copperDark: hex('#5c3a24'), copperLight: hex('#b07a4e'), verdigris: hex('#55706a'),
  clothBlue: hex('#3f5e86'), clothCream: hex('#cfc3a8'),
};

export const WAVE2_SPECS = [
  {
    id: 'stable',
    name: 'Timber-framed stable',
    style: 'stable',
    seed: 711,
    region_tag: 'temperate_village',
    description: '12 x 6 m timber-framed livery stable: stone plinth and low stone rear/side walls, four open-front stalls with Dutch half-doors, hay racks and troughs, tack and blankets over the partitions, hayloft door + pulley hoist on the right gable, cart wheel, barrels, crates and hay bales.',
    palette: STABLE_PALETTE,
    blocks: [{
      halfW: 6, halfD: 3, offset: [0, 0], storeys: 1,
      roof: 'Roof_RoundTiles_6x12 (rotY 90, ridge along X)', gable: 'Roof_Front_Brick6 (left/right ends)',
    }],
    door: { x: 0, half: 0.6, note: 'open centre stall bay (x -1.2..1.2) on the +Z front' },
    pivot: 'ground centre of the 12 x 6 m wall rectangle, +Z = open stall front',
  },
];

export const BATHHOUSE_SPEC = {
    id: 'bathhouse',
    name: 'Stone-and-timber bathhouse',
    style: 'bathhouse',
    seed: 812,
    region_tag: 'temperate_town',
    description: '8 x 7 m stone-and-timber bathhouse: stone walls under heavy timber framing, gabled weathered tile roof with a louvered vent cupola, covered front porch with double doors and steps, copper water tank on a timber stand with feed/overflow pipes, wooden bathing tub, bench and lantern.',
    palette: BATH_PALETTE,
    blocks: [{
      halfW: 4, halfD: 3.5, offset: [0, 0], storeys: 1,
      roof: 'Roof_RoundTiles_8x8', gable: 'Roof_Front_Brick8',
    }],
    door: { x: 0, half: 0.66, note: 'central double door on the +Z front porch' },
    pivot: 'ground centre of the 8 x 7 m wall rectangle, +Z = front porch',
  };


const LIBRARY_PALETTE = {
  timber: hex('#4c3a2c'), timberDark: hex('#33261c'), timberLight: hex('#6a513a'), timberGrey: hex('#5d554a'),
  roofGrade: hex('#4c392f'), roofTileDark: hex('#2e221c'), roofTile: hex('#684a3b'),
  moss: hex('#4b543c'), mossLight: hex('#5a6346'),
  plasterTint: hex('#ddd2ba'), plasterDirty: hex('#c4b69c'), brickTint: hex('#92877a'),
  stone: [hex('#8a8478'), hex('#797468'), hex('#979186'), hex('#827c71'), hex('#69645a')],
  clothBlue: hex('#3d5878'), clothRed: hex('#7e3a2e'),
  bookRed: hex('#8e3f32'), bookBlue: hex('#3e5a7c'), bookGreen: hex('#4e6748'), bookOchre: hex('#b08a44'), bookCream: hex('#d8ccb0'),
};

export const LIBRARY_SPEC = {
  id: 'library',
  name: 'Stone-and-timber library',
  style: 'library',
  seed: 913,
  region_tag: 'temperate_town',
  description: 'Two-storey 7 x 6 m stone-and-timber atheneum: fieldstone base, timber-framed cream plaster storeys, steep weathered tile roof with timber gables, tall arched windows on both storeys, full-height porch posts framing the door, book-emblem hanging sign, stacked book crates and a reading bench.',
  palette: LIBRARY_PALETTE,
  blocks: [{
    halfW: 3.5, halfD: 3.0, offset: [0, 0], storeys: 2,
    roof: 'Roof_RoundTiles_6x6', gable: 'Roof_Front_Brick6',
  }],
  door: { x: 0, half: 0.62, note: 'single door on the +Z front under the porch posts' },
  pivot: 'ground centre of the 7 x 6 m wall rectangle, +Z = front door / porch',
};

WAVE2_SPECS.push(BATHHOUSE_SPEC, LIBRARY_SPEC);

export const WAVE2_BY_ID = Object.fromEntries([...WAVE2_SPECS].map((s) => [s.id, s]));
