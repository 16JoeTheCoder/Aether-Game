#!/usr/bin/env node
// make_strips.mjs - stitch the iso quadrant (bottom-left 640x400 of each quad render) of the four
// states left-to-right (UC -> intact -> damaged -> destroyed) into a continuity strip PNG.
//   node assets/tools/asset-pipeline/pairs/b2-work-b/make_strips.mjs
import fs from 'node:fs';
import path from 'node:path';
import { HERE } from './lib_b.mjs';
import { decodePng, encodePng } from './lib_b.mjs';

const RENDERS = path.join(HERE, 'renders');
const STATES = ['under_construction', 'intact', 'damaged', 'destroyed'];
const GAP = 8;
const TILE_W = 640, TILE_H = 400, X0 = 0, Y0 = 400; // bottom-left iso quadrant of the 1280x800 quad

for (const asset of ['windmill', 'sawmill']) {
  const tiles = STATES.map((st) => {
    const f = path.join(RENDERS, `${asset}_${st}_quad.png`);
    if (!fs.existsSync(f)) throw new Error(`missing render ${f}`);
    const img = decodePng(f);
    if (img.width !== 1280 || img.height !== 800) throw new Error(`${f}: unexpected size ${img.width}x${img.height}`);
    return img;
  });
  const W = TILE_W * 4 + GAP * 3, H = TILE_H;
  const rgb = Buffer.alloc(W * H * 3, 14);
  tiles.forEach((img, ti) => {
    const ox = ti * (TILE_W + GAP);
    for (let y = 0; y < TILE_H; y += 1) for (let x = 0; x < TILE_W; x += 1) {
      const si = ((Y0 + y) * img.width + (X0 + x)) * img.channels;
      const di = (y * W + ox + x) * 3;
      rgb[di] = img.data[si]; rgb[di + 1] = img.data[si + 1]; rgb[di + 2] = img.data[si + 2];
    }
  });
  const out = path.join(RENDERS, `${asset}_continuity_strip.png`);
  const bytes = encodePng(out, W, H, rgb);
  console.log(`${asset}: ${path.basename(out)} ${W}x${H} ${bytes} bytes`);
}
