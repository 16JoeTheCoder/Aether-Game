# WAVE_CONTEXT — shared rules for every Aether asset-wave builder & gate

Repo: `/home/main/Documents/Aether-Game`, branch `nextpass`. Work in this checkout; never switch or
reset branches, never spawn worktrees, never run `git` commands, never touch `aether/.godot/`, never
launch the GUI editor, never touch `assets/fresh untouched assets/` or `aether/assets/models/generated/`
folders other than your own lane folder.

## Read only this (cold start — do not scan the repo)

1. Your lane brief: `assets/tools/generated-pipeline/waves/waveN/<lane>.md`
2. `ART_STYLE.md` (repo root)
3. `assets/tools/generated-pipeline/README.md`
4. This file
5. ONE existing generator example from `/home/main/Documents/open-world/_work/custom_assets/` named in
   your lane brief (read-only reference for mesh-building style).
6. `assets/tools/generated-pipeline/rig-ref/rig-manifest.json` only if you need bone names.

Do not read other lanes' briefs, other wave docs, game code, catalogs, or generated asset libraries.

## Write only in your lane's folders

- Generator (tracked): `assets/tools/generated-pipeline/generators/<folder>/build_*.mjs`
- Scratch (untracked, git-ignored): `_work/generated_assets/<folder>/` (raw GLBs, logs, QC PNGs)
- Final assets: `aether/assets/models/generated/<folder>/<name>/<name>_lod0.glb`, `<name>_lod1.glb`,
  `<name>.json`
- Gate lane only: `assets/tools/generated-pipeline/waves/waveN/gate_report.md` + `_work/generated_assets/gate/`

**Forbidden:** `godot --import`, editing `aether/data/generated_assets.json` or
`aether/data/asset_catalog.json`, editing game code / Stage 3 files, committing, writing outside your
folders, modifying existing 241 generated asset folders, downloads/third-party assets/textures.

## Generator skeleton (correct paths for this repo)

```js
// assets/tools/generated-pipeline/generators/<folder>/build_<batch>.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execFileSync } from 'node:child_process';
import { Part, writeProp, bounds, rng, DEG, shade } from '../../lib/props.mjs';
import { readGlb } from '../../lib/glb.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PIPE = path.resolve(HERE, '../..');            // assets/tools/generated-pipeline
const REPO = path.resolve(PIPE, '../../..');         // repo root
const FOLDER = 'YOUR_FOLDER';                        // from your lane brief
const RAW = path.join(REPO, '_work/generated_assets', FOLDER, 'raw');
const OUT = path.join(REPO, 'aether/assets/models/generated', FOLDER);

function pack(rawFile, outDir, idOut, ratio = 1.0) {
  execFileSync(process.execPath, [
    path.join(PIPE, 'lod.mjs'), '--in', rawFile, '--out-dir', outDir, '--id', idOut, '--ratios', String(ratio),
  ], { stdio: 'inherit' });
}

function worldStats(file) {
  const { json } = readGlb(file);
  const nodes = json.nodes ?? [];
  const parent = new Array(nodes.length).fill(-1);
  nodes.forEach((n, i) => (n.children ?? []).forEach((c) => { parent[c] = i; }));
  const off = (i) => { const t = [0, 0, 0]; for (let k = i; k >= 0; k = parent[k]) { const v = nodes[k].translation ?? [0, 0, 0]; t[0] += v[0]; t[1] += v[1]; t[2] += v[2]; } return t; };
  let tris = 0; const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  nodes.forEach((n, i) => {
    if (n.mesh === undefined) return;
    const o = off(i);
    for (const prim of json.meshes[n.mesh].primitives ?? []) {
      tris += Math.round((json.accessors[prim.indices]?.count ?? 0) / 3);
      const acc = json.accessors[prim.attributes.POSITION];
      for (let c = 0; c < 3; c += 1) { min[c] = Math.min(min[c], acc.min[c] + o[c]); max[c] = Math.max(max[c], acc.max[c] + o[c]); }
    }
  });
  return { tris, min, max, size: [0, 1, 2].map((c) => max[c] - min[c]) };
}

function buildAsset(def) {
  fs.mkdirSync(RAW, { recursive: true });
  const outDir = path.join(OUT, def.name);
  fs.mkdirSync(outDir, { recursive: true });
  const raw0 = path.join(RAW, `${def.name}_raw0.glb`);
  const raw1 = path.join(RAW, `${def.name}_raw1.glb`);
  writeProp(raw0, def.name, def.parts(0));   // authored LOD0
  writeProp(raw1, def.name, def.parts(1));   // authored LOD1
  pack(raw0, outDir, def.name);              // -> outDir/<name>_lod0.glb
  const tmp = path.join(RAW, '_lods');
  fs.mkdirSync(tmp, { recursive: true });
  pack(raw1, tmp, `${def.name}_auth1`);      // -> tmp/<name>_auth1_lod0.glb
  fs.copyFileSync(path.join(tmp, `${def.name}_auth1_lod0.glb`), path.join(outDir, `${def.name}_lod1.glb`));
  const s0 = worldStats(path.join(outDir, `${def.name}_lod0.glb`));
  const s1 = worldStats(path.join(outDir, `${def.name}_lod1.glb`));
  const sidecar = {
    id: def.name,
    size_m: s0.size.map((v) => Number(v.toFixed(2))),
    place: def.place,
    solid: def.solid,
    tris_lod0: s0.tris,
    tris_lod1: s1.tris,
    ...def.meta,   // aether_use, wave, lane, tags, attach_bone, attach_offset_m, socket_role, emissive_slot, spin_pivot ...
  };
  fs.writeFileSync(path.join(outDir, `${def.name}.json`), JSON.stringify(sidecar, null, 2) + '\n');
  console.log(`${def.name}: lod0=${s0.tris} lod1=${s1.tris} (${(s1.tris / s0.tris * 100).toFixed(1)}%) size=${s0.size.map((v) => v.toFixed(2)).join('x')} min_y=${s0.min[1].toFixed(3)}`);
}
```

- Build each asset as `Part` closed solids (see `lib/props.mjs`: `box/cylinder?` available: `box`, `lathe`,
  `ring`, `extrude`, `tube`, `ico`; every primitive is a closed solid and `Part.solid()` rejects holes).
  Parts list: `parts[0]` = root part with `pivot = [0,0,0]` (asset origin); optional extra `Part('spin_pivot', [x,y,z])`
  / `Part('emissive_slot', [x,y,z])` children become named nodes in LOD0/LOD1.
- Keep root pivot at `[0,0,0]` so authored coordinates are asset coordinates. Ground floor props so world
  `min_y = 0`, centred on X/Z, front toward `-Z`. Wearables: mesh around the asset origin (socket/grip point).
- Only `rng(fixedSeed)`; rebuilds must be deterministic. Palette hex sRGB → `writeProp` converts to linear.
- Authored LOD1 must keep the silhouette and the same named nodes, with **35–60%** of LOD0 triangles
  (simplify details; do not let gltfpack decimate LOD0 instead).

## Sidecar example (wave 1 wearable)

```json
{
  "id": "ringwright_chakram",
  "size_m": [0.52, 0.52, 0.10],
  "place": "wearable",
  "solid": false,
  "tris_lod0": 980,
  "tris_lod1": 430,
  "attach_bone": "hand_r",
  "attach_offset_m": [0.0, 0.08, -0.02],
  "socket_role": "chakram",
  "wave": 1,
  "lane": "W1-A",
  "aether_use": "Ringwright's thrown crescent chakram blade held in the right hand.",
  "tags": ["hero_gear", "ringwright"]
}
```

Floor props use `"place": "floor"` (or `wall`/`ceiling`/`table_top`), `solid: true|false`, and omit
`attach_bone`/`attach_offset_m`. Declare `"emissive_slot": true` / `"spin_pivot": true` /
`"sway_pivot": true` ONLY when the LOD0 (and LOD1) root has a node named exactly that.
`attach_offset_m` = offset from the bone bind position to the asset origin, rest-pose world axes
(Y up, front -Z); it is informational for the later wiring pass (suggested values are in each brief).

## Exact commands (from repo root `/home/main/Documents/Aether-Game`)

```bash
# 1. build all assets of your lane (writes GLBs + sidecars into your folder)
node assets/tools/generated-pipeline/generators/<folder>/build_<batch>.mjs

# 2. validate (must be all PASS, exit 0)
node assets/tools/generated-pipeline/check_asset.mjs aether/assets/models/generated/<folder>
node assets/tools/generated-pipeline/verify-glb.mjs aether/assets/models/generated/<folder> --profile vcol

# 3. QC sheets — BATCHED (recommended): one Godot launch for the whole list, through the machine-wide gdq queue
#   jobs.tsv: one line per job, TAB separated: <glb>\t<out_png>\t<label>
assets/tools/generated-pipeline/qc_batch.sh --preview jobs.tsv   # fast OpenGL 960x720 iteration pass
assets/tools/generated-pipeline/qc_batch.sh --final   jobs.tsv   # Vulkan 1280x960 final proof sheets

# QC sheet — ONE asset through gdq (never call godot directly for QC; start many renders together — no slot cap)
QC_GLB=res://assets/models/generated/<folder>/<name>/<name>_lod0.glb \
QC_OUT=/home/main/Documents/Aether-Game/_work/generated_assets/<folder>/<name>_qc.png \
QC_LABEL=<name> \
assets/tools/generated-pipeline/qc_run.sh --path aether --rendering-driver vulkan --resolution 1280x960 \
  res://tools/generated_qc/qc_turntable.tscn
```

Efficiency: build/validate everything first; use `--preview` batches for iteration (no need to re-render
unchanged assets); after tiny edits re-render only the changed asset(s) or 2 static + 1 anim strip; run one
`--final` batch for the whole lane folder before reporting so every `_qc.png` is a fresh 1280x960 sheet.
Animated previews: `qc_anim.tscn` with `QC_LAYOUT=8x1` (cheap 8×1 strip, one frame_post_draw per frame).

The QC sheet is 2×2: front (-Z), 3/4 hero, side (+X), back (+Z). Inspect each PNG with the `read` tool
(image), check silhouette/floating parts/palette/proportions, fix and rebuild. Iterate up to 6 times per
asset. Never run `godot --headless --path aether --import`; renders/QC go only through
`qc_run.sh`/`qc_batch.sh` (gdq), which adds `--disable-vsync`/`--max-fps 60` and starts as many jobs as
the card/RAM/CPU can take — no manual window cap. If gdq queues a job, that is normal: leave it running
(`gdq status` shows the queue).

## Acceptance checks before reporting

- `check_asset.mjs` all PASS for your folder (enforces contract, tris/LOD ratio, palette, bones,
  grounded floor `min_y`, `size_m` match, declared pivot nodes, break_pair siblings).
- `verify-glb.mjs --profile vcol` all PASS for your folder.
- One inspected QC sheet per asset at `_work/generated_assets/<folder>/<name>_qc.png`.
- Size within ±10% of the brief; LOD0/LOD1 budgets as in the brief; palette limits of `ART_STYLE.md`.
- Deterministic generator saved in `assets/tools/generated-pipeline/generators/<folder>/`.
- No files written outside your lane folders; no commits.

## Report format (compact, no essays)

```
LANE <W1-A> <folder> — built 7/7
- <name>: lod0=980 lod1=430 (44%) size=0.52x0.52x0.10 min_y=0.00 | check PASS | qc=_work/generated_assets/<folder>/<name>_qc.png | ok
...
Validation: check_asset 7/7 PASS | verify-glb 7/7 PASS
Known defects: none / <list>
```
