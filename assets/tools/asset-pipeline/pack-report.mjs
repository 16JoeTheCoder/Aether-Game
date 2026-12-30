#!/usr/bin/env node
// Writes PACK_USAGE.md: which props / village / nature pack pieces the game draws, at git HEAD and now.
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '../../..');
const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8', maxBuffer: 64e6, stdio: ['ignore', 'pipe', 'ignore'] });
const PACKS = ['props', 'village', 'nature'];
const CODE = ['aether/scripts', 'aether/scenes', 'aether/tools'];

// Why a piece stays out of the world. First match wins.
const REASONS = [
  [/_Cloth$/, 'cloth layer of a banner, not a piece of its own'],
  [/^Banner|^Torch|^Lantern_Wall|^Shield|Vine|Shutters|^Window|^Balcony|^Overhang_Roof/, 'hangs on a wall; on open ground it would float'],
  [/^Wall_|^Corner|^Door|^Floor|^Roof|^Stair|^Overhang|Chimney|^HoleCover|Border|Support/, 'modular building part; needs a building around it'],
  [/^Bed|^Bookcase|^Book|^Cabinet|^Chandelier|^Candle|^Chalice|^Potion|^Scroll|^Coin/, 'indoor furnishing or tabletop item; unreadable or odd outdoors'],
  [/^Sword|^Axe|^Pickaxe/, 'single hand tool that would stand on its tip; the weapon stands and piles cover it'],
];

function sources(head) {
  const files = head
    ? git('ls-tree', '-r', '--name-only', 'HEAD', '--', ...CODE).split('\n')
    : git('ls-files', '-co', '--exclude-standard', '--', ...CODE).split('\n');
  let text = '';
  for (const f of files) {
    if (!/\.(gd|tscn)$/.test(f) || f.endsWith('smoke_test.gd')) continue;
    if (head) text += git('show', `HEAD:${f}`);
    else if (existsSync(join(root, f))) text += readFileSync(join(root, f), 'utf8');
  }
  const read = (f) => {
    if (!head) return existsSync(join(root, f)) ? readFileSync(join(root, f), 'utf8') : '';
    try { return git('show', `HEAD:${f}`); } catch { return ''; }
  };
  const catalog = JSON.parse(read('aether/data/asset_catalog.json'));
  // Only the world_props role is drawn by path; the scatter skips pebbles and path stones.
  const scatter = Object.values(catalog.world_props ?? {}).flat().filter((p) => !/Pebble|RockPath/.test(p));
  const dressing = read('aether/data/dressing.json');
  const pooled = dressing ? Object.values(JSON.parse(dressing).pack).map((e) => e.path) : [];
  return { text, paths: new Set([...scatter, ...pooled]) };
}

const before = sources(true);
const after = sources(false);
const used = (src, pack, name) =>
  src.paths.has(`res://assets/packs/${pack}/${name}.gltf`) || new RegExp(`["/]${name}(\\.gltf)?"`).test(src.text);

let out = '# Pack usage (props, village, nature)\n\nWritten by `node assets/tools/asset-pipeline/pack-report.mjs`. "Before" is git HEAD, "after" the working tree.\n\n';
out += '| Pack | Pieces | Used before | Used after |\n| :--- | ---: | ---: | ---: |\n';
let detail = '';
for (const pack of PACKS) {
  const names = readdirSync(join(root, 'aether/assets/packs', pack)).filter((f) => f.endsWith('.gltf')).map((f) => f.slice(0, -5)).sort();
  const was = names.filter((n) => used(before, pack, n));
  const now = names.filter((n) => used(after, pack, n));
  out += `| ${pack} | ${names.length} | ${was.length} | ${now.length} |\n`;
  detail += `\n## ${pack}\n\nUsed before: ${was.join(', ') || 'none'}\n\nNewly used: ${now.filter((n) => !was.includes(n)).join(', ') || 'none'}\n\nLeft out:\n\n`;
  const left = names.filter((n) => !now.includes(n));
  detail += left.map((n) => `- ${n}: ${REASONS.find(([re]) => re.test(n))?.[1] ?? 'not placed yet'}`).join('\n') || 'none';
  detail += '\n';
}
writeFileSync(join(root, 'PACK_USAGE.md'), out + detail);
console.log(out);
