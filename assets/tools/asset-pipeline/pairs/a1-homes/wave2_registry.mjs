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

WAVE2_SPECS.push(BATHHOUSE_SPEC);

export const WAVE2_BY_ID = Object.fromEntries([...WAVE2_SPECS].map((s) => [s.id, s]));
