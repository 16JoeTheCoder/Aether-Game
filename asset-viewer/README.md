# Aether Asset Viewer

A single-binary local asset browser for **Aether-Game**. It indexes every GLB asset across one
repository root or several git worktrees (metadata, states/LODs, animation clips, triangle counts,
renders, icons/portraits, audio WAVs, docs/builders), serves a web UI for inspecting and reviewing
them, and persists review state (viewed flags, status, notes) to a JSON file.

The Rust backend embeds the `web/` folder into the binary at compile time (`rust-embed`), so the
released executable is self-contained: **Node is not needed at runtime** (Node is only used when
editing the web frontend).

## Features

- **Multi-worktree indexing** — point it at one checkout or `--all-worktrees` to merge the main
  checkout with every sibling worktree under `../Aether-Game-worktrees/*` and
  `./Aether-Game-worktrees/*`. Duplicate copies of an asset are collapsed to one canonical entry
  (the owning pair worktree wins over inherited copies; the main checkout wins for
  base/custom/shared assets; the newest file breaks ties) and the other roots are listed in
  `all_roots`.
- **Fast & robust** — indexes 150+ assets across 14 roots in well under a second. GLB headers and
  WAV headers are parsed in-process with no external commands; malformed files are recorded with an
  `error` field instead of failing the index.
- **Rich asset info** — states and variants (`lod0/1/2`, `limbs`, `dismembered`), per-file triangle
  counts, skinning, animation clips with durations, bounds, materials/textures/emissive/sockets,
  raw `<id>.json` metadata plus a compact `placement` summary, renders, icons/portraits previews,
  docs and builder scripts.
- **In-browser review** — view GLBs, animation clips, renders and audio; mark clips/assets viewed,
  set Approved / Needs Fix, write notes; state is saved atomically to disk and mirrored to
  `localStorage`. A Markdown report can be exported (client-side download, plus `GET /api/export`).
- **Audio** — base SFX from `aether/assets/packs/audio` and `structure_*` WAVs from the
  `pass2/transition-audio` worktree, with HTTP Range support for seeking.
- **Works with any 3D project** — point `--root` at a folder without an Aether layout (or pass
  `--generic` on an Aether root) and every `.glb`/`.gltf` found is grouped into assets
  (`generic/<folder>`), with metadata, previews and renders picked up from sibling files
  ([details](#other-3d-projects-generic-mode)).
- **Agent-readable review feed** — review comments saved by the web UI are exposed as normalised
  JSON (`GET /api/comments`) and as the first section of the Markdown export (`GET /api/export`), so
  an assistant can read open feedback directly from the state file or over HTTP
  ([details](#agent-workflow--comments)).
- **Cross-platform** — one codebase for Windows and Linux (macOS works too); no shell scripts needed
  at runtime.

## Requirements

- **Rust 1.80+** (built and tested with Rust 1.100, edition 2021) and Cargo.
- Node 22 is only needed if you edit the frontend in `web/` (it is pre-built / embedded).
- No external tools (`git`, Python, ffprobe, etc.) are required at runtime.

## Build & run

Run from the **repository root** (`Aether-Game/`, the folder containing `aether/` and `asset-viewer/`):

```bash
# Linux / macOS — first run builds the release binary, later runs are instant
./asset-viewer/run.sh

# or with plain Cargo from the repo root
cargo run --release --manifest-path asset-viewer/Cargo.toml -- --root .

# review every worktree alongside the main checkout (pre-merge)
./asset-viewer/run.sh --all-worktrees
```

```powershell
# Windows (PowerShell), from the repository root
.\asset-viewer\run.ps1
.\asset-viewer\run.ps1 --all-worktrees
# or with plain Cargo
cargo run --release --manifest-path asset-viewer/Cargo.toml -- --root .
```

The default `--root` is the current working directory, so invoking the script from the repository
root indexes that checkout (no arguments needed). The browser opens automatically at
<http://127.0.0.1:4173> (if busy the next free port is chosen); pass `--no-open --port 4188` to
suppress/choose. Test & build inside `asset-viewer/`: `cargo test` (34 tests), `cargo build --release`
(produces `asset-viewer/target/release/asset-viewer` or `asset-viewer.exe`).

`run.sh` / `run.ps1` keep the caller's working directory and only add
`--manifest-path <this folder>/Cargo.toml`, so relative `--root` values resolve from where you
invoked them.

### Multi-worktree mode

```bash
# from the main checkout (or any root that has ../Aether-Game-worktrees/*)
cargo run --release -- --root /path/to/Aether-Game --all-worktrees --no-open --port 4188
```

`--all-worktrees` adds sibling directories that contain `aether/assets` or `assets` (or
`aether/assets/packs/audio`), skipping `asset-bible`, `asset-viewer` and non-asset folders.
`transition-audio` is included for its `structure_*` WAVs. Each root's branch is read best-effort
from its `.git` file/dir + `HEAD`.

## CLI flags

```
asset-viewer [--root <path>]... [--all-worktrees] [--port <u16>] [--host <ip>]
             [--state <path>] [--generic] [--no-open]
```

| Flag | Meaning |
| :--- | :--- |
| `--root <path>` | Root to scan. Repeatable. Default: current working directory. The first root is labelled `main` (`is_main: true`). |
| `--all-worktrees` | Also add sibling worktrees from `../Aether-Game-worktrees/*` and `./Aether-Game-worktrees/*`. |
| `--port <u16>` | Port to listen on (default `4173`). If busy, the next 20 ports are tried, then an OS-assigned port. |
| `--host <ip>` | Address to bind (default `127.0.0.1`). Use `0.0.0.0` to expose on the LAN. |
| `--state <path>` | State file. Falls back to `$ASSET_VIEWER_STATE`, then `./asset-viewer-state.json` (relative to cwd). |
| `--generic` | Also scan non-Aether `.glb`/`.gltf` files under Aether roots as `generic/<folder>` assets. Roots without an Aether layout are scanned generically automatically, so the flag is optional for non-Aether projects. |
| `--no-open` | Do not launch the browser (`xdg-open` / `open` / `cmd /C start`). |
| `-h, --help`, `-V, --version` | Usage / version. |

### State file

- Default path: `--state`, else env `ASSET_VIEWER_STATE`, else `./asset-viewer-state.json`.
- Writes are atomic (temp file in the same directory + rename); parent folders are created on
  demand. A missing or corrupt state file is treated as `{}` — it never crashes the server.
- The web UI's state shape is `{ "viewed": {key: true}, "status": {key: "approved"|"needs_fix"},
  "notes": {key: "text"}, "comments": [...], "updated_at": <ms> }`, where `viewed` keys are
  `asset:<key>` for whole assets/audio and `anim:<assetKey>:<clip>` for clips. `comments` holds
  review comments — either an array of comment objects or a map `id -> object` (both accepted by
  `/api/comments` and `/api/export`). `POST /api/state` accepts any JSON object up to 5 MB and
  preserves extra fields such as `comments` verbatim.

## HTTP API

| Route | Description |
| :--- | :--- |
| `GET /` | Embedded web UI (`web/index.html`); other non-API paths serve embedded files (`/app.js`, `/styles.css`, `/vendor/...`) or 404. |
| `GET /api/index` | Current index JSON. |
| `POST /api/reindex` | Rescan stored roots (in a blocking worker) and return the new index. |
| `GET /api/state` | Saved review state (`{}` when absent/corrupt). |
| `POST /api/state` | Save a JSON object atomically; returns `{"ok":true}`. |
| `GET /api/comments` | Normalised review comments from the saved state: `{open: [...], resolved: [...], count_open, count_resolved}`. Optional `?status=open` / `?status=resolved` / `?status=all` filters the arrays. Each item: `id, assetKey, assetName, clip, state, variant, text, status, created_at`. |
| `GET /api/export` | Markdown report built from the saved state + index: **Comments** section first (open, then resolved), then progress, notes/status/viewed and clip progress. |
| `GET /files/{root_id}/{*rel}` | Raw file from root `root_id`. Rejects `..`, absolute paths and symlink escapes; sends `Cache-Control: no-store`, correct MIME types, and single-request HTTP `Range` (206/416) for audio/GLB/etc. |

## How auto-scraping works

**Roots & branches.** Each root is scanned relative to itself. Branch = `<gitdir>/HEAD` →
`refs/heads/<branch>`, where `<gitdir>` comes from the `.git` directory or a `gitdir:` file.

**GLB sources & keys**

| Source (per root) | Pair | Key | Category |
| :--- | :--- | :--- | :--- |
| `aether/assets/models/pairs/<pair>/<id>/**/*.glb` (also `assets/models/pairs/...`, plus legacy layer-1 `assets/models/gate/<id>/...`) | `<pair>` | `<pair>/<id>` | mapped from pair + id |
| `aether/assets/models/custom/<name>_lodN.glb` (also layer-1 `assets/models/custom/<name>/`) | `custom` | `custom/<name>` | `custom` |
| `aether/assets/models/shared_attachments/<name>_lodN.glb` | `shared` | `shared/<name>` | `custom` |
| `aether/assets/models/raider_gear/<name>_lodN.glb` | `base` | `base/<name>` | `base` |
| `aether/assets/models/<name>_lodN.glb` and base model folders (e.g. `web_slinger/chest_emblem_lod0.glb`) | `base` | `base/<name>` | `base` |
| `aether/assets/packs/mobs/<name>.glb` | `base` | `base/pack_<name>` | `base` |
| `aether/assets/models/pairs/f2-world-b/icons/icons.json` entries | `f2-world-b` | `f2-world-b/icon_<id>` | `icon` |
| `aether/assets/models/pairs/f2-world-b/boss_portraits/boss_portraits.json` entries | `f2-world-b` | `f2-world-b/boss_portrait_<id>` | `portrait` |

Categories: `a1-homes`, `a2-civic`, `b1-work-a` → building; `b2-work-b` → building except
`mine_cart` (world); `c1-faith-a` → building except `graveyard`, `ruined_castle` (world);
`c2-defence` → building except `barricade*` (world); `f1-world-a` → building for `dwarf_shrine`,
`outpost_*`, `ruined_church`, else world; `f2-world-b` → world; `gate` → building for `house_01`
else creature; `d-creatures` → creature; `e1-dwarves` → character; `f3-sky` → sky; `f3-water` →
water; `custom`/`shared` → custom; `base` → base.

**Canonical de-duplication.** Every occurrence of a key is scored: owning pair root (`root label ==
pair`, `d-creatures` on `gate`, or `shared`/`custom`/`base` on the main root) +100; main root +40;
`aether/assets/models/...` +20 vs `assets/models/...` −10; ties go to the newest mtime, then lowest
root id and path. Only the canonical directory's files populate `states`; other root labels appear
in `all_roots`.

**Filename → state / variant.** For asset id `<id>`, the `.glb` stem is stripped of a leading
`<id>_`. Tokens split on `_`: `lod0|lod1|lod2|…` → variant `lodN` (`lod: N`), `limbs` → `limbs`,
`dismembered|dismember` → `dismembered`; remaining tokens joined with `_` become the **state**
(`default` if none). Example: `house_cottage_small_under_construction_lod0.glb` → state
`under_construction`, variant `lod0`. `bull_mutated_s1_lod0.glb` → `default`/`lod0`.
`wolf_mutated_limbs.glb` → `default`/`limbs`. Skipped: `tmp_*`, dotfiles, `*_raw.glb`, `raw.glb`,
`opt.glb`, `*_rig.glb`, and files that neither match the id nor carry a variant token.
States are ordered `under_construction, intact, damaged, destroyed, ruined, ruined_stone, broken,
rebuilt, default`, then alphabetically; variants are ordered `lod0, lod1, lod2, limbs,
dismembered, default`. `default_state` prefers `intact`, then `default`, then `ruined`, then the
first state.

**GLB parsing.** Header (`glTF`, version 2) + first `JSON` chunk only: triangles (index count / 3,
else POSITION count / 3), `skinned` (non-empty `skins`), `animations` (`name`, duration = max
sampler input accessor `max[0]`, de-duplicated by name keeping the max), `bounds_min/max`
(accumulated POSITION accessor min/max), materials, textures, `has_emissive` (non-zero
`emissiveFactor` or `KHR_materials_emissive_strength`) and `sockets` (node names containing
"Socket" or exactly `Head`, `Core`, `Lens`, `Beacon`). Unreadable/broken GLBs stay in their state
with an `error` field and zeroed stats.

**Metadata & placement.** `<asset_dir>/<id>.json` is parsed best-effort into `metadata` (`null` when
absent). `name` = metadata `name`/`display_name` else prettified id; `kind` = metadata
`kind`/`role`/`type` else category. `placement` compacts `region_tag`, `footprint` (`"14.77 x 8.73
m"`), `height`, `door_direction`, `door_clearance`, `waterline_y`, `submerged_depth_m`,
`height_above_water_m`, `sky_role`, `lod1_begin_distance_m` (or `lod.begin_distance_m`),
`placement_note`, `usage_note`, `placement`, `mood_palette`, `palette_note`, `silhouette_note`,
`interact`, `scene`, `pivot`, `units`, `size`, plus `triangles_*` / `lod*_triangles`.

**Renders, previews, docs, builders.** Renders = PNGs in `assets/tools/asset-pipeline/gate/renders`
(pair `gate`) or `assets/tools/asset-pipeline/pairs/<pair>/renders` whose name is `<id>.png` or
starts with `<id>_` (natural-sorted, `{label, url, rel}`). Icons/portraits get `previews` from
`<raw_id>.png` / `.svg` next to their manifest. `docs` are the existing files among `QWEN_NOTES.md`,
`log.md`, `decision.md`, `PICKUP.md`, `HANDOFF.md`, `COLLAPSE_STORY.md`, `VILLAGE_LAYOUTS.md`,
`SKY_OBJECTS.md`, `WATER_OBJECTS.md` in that pair's tools folder; `builders` are `build_*.mjs`
there.

**Audio.** `aether/assets/packs/audio/*.wav` per root. Duration/fmt come from RIFF header chunks
(`fmt ` + `data`). Duplicates by filename: `structure_*` prefer the branch `pass2/transition-audio`
(else newest); everything else prefers the main root. Items are
`{key: "audio:<stem>", name, rel, url, root_id, root_label, branch, size, duration_s, group}` with
`group` = `structure` or `base`.

**Index schema (summary).**

```json
{
  "generated_at": "2026-12-28T14:19:59Z", "generated_at_ms": 1798467599514,
  "roots": [{"id": 0, "label": "main", "path": "...", "branch": "main", "is_main": true}],
  "stats": {"assets": 158, "clips": 278, "audio": 66, "buildings": 36, "creatures": 13,
            "characters": 6, "world": 29, "sky": 9, "water": 10, "custom": 26, "base": 20,
            "icons": 6, "portraits": 3, "clips_total_entries": 668},
  "assets": [{
    "key": "a1-homes/stable", "id": "stable", "name": "Timber-framed stable", "pair": "a1-homes",
    "category": "building", "root_id": 1, "root_label": "a1-homes", "branch": "pass1/a1-homes",
    "asset_dir_rel": "aether/assets/models/pairs/a1-homes/stable", "kind": "building",
    "states": [{"state": "intact", "label": "Intact", "files": [
      {"variant": "lod0", "lod": 0, "url": "/files/1/aether/.../stable_intact_lod0.glb",
       "rel": "aether/...", "size": 123, "tris": 14740, "skinned": false, "animations": [],
       "bounds_min": [-7.0, 0.0, -4.1], "bounds_max": [7.7, 8.6, 4.6], "materials": 1,
       "textures": 0, "has_emissive": false, "sockets": []}]}],
    "default_state": "intact", "clips": [], "has_animations": false,
    "metadata": {"...": "raw <id>.json"}, "placement": {"footprint": "14.77 x 8.73 m"},
    "renders": [{"label": "stable_intact_quad", "url": "/files/1/...", "rel": "..."}],
    "previews": [], "docs": ["assets/tools/.../log.md"], "builders": [".../build_stable.mjs"],
    "all_roots": []
  }],
  "audio": [{"key": "audio:air_burst", "name": "air_burst.wav", "rel": "...", "url": "...",
             "root_id": 0, "root_label": "main", "branch": "main", "size": 53292,
             "duration_s": 0.302, "group": "base"}]
}
```

(`clips` = sum over assets of unique clip names; `clips_total_entries` = sum of animation entries
over all GLB files. Icons/portraits have `states: []`, `default_state: ""`.)

## Other 3D projects (generic mode)

The viewer is not tied to Aether. Point it at any folder:

```bash
asset-viewer --root /path/to/any/project --no-open
# or
cargo run --release -- --root /path/to/any/project --no-open --port 4180
```

If the root has **no Aether layout** (no `aether/assets` and no `assets/models` directory), the
generic scanner runs automatically. On an Aether root, pass `--generic` to *also* index stray
`.glb`/`.gltf` files that the Aether scan does not own (files/directories already handled by the
Aether scan — `aether/assets/models`, `assets/models`, `aether/assets/packs` — are skipped, so no
asset is listed twice).

**What gets scanned.** Every `.glb` and `.gltf` under the root, recursively, skipping `.git`,
`node_modules`, `target`, `.godot`, `dist`, `build`, `iron_aether_swarm_pack`, hidden directories,
`assets/fresh untouched assets`, `assets/engines`, `asset-viewer/web/vendor`, symlinked
directories/files, and intermediate files (`tmp_*`, `*_raw.glb`).

**Grouping, ids and keys.**

- All models in the **same folder** form one asset. `asset id` = folder name; `key` =
  `generic/<folder path relative to the root>` (e.g. `characters/hero/hero.glb` →
  `generic/characters/hero`, id `hero`).
- Models **directly in the root** are grouped by file stem without a trailing `_lodN`
  (`hero.glb` + `hero_lod1.glb` → `generic/hero`).
- `pair` is always `generic`, so generic keys can never collide with Aether keys
  (`a1-homes/…`, `base/…`, …). Canonical de-duplication and `all_roots` still apply when several
  roots contain the same relative folder (e.g. `--root projA --root projB`): the newest copy wins,
  the other root labels are listed in `all_roots`.
- **Category** is inferred from the folder path components: `chars`/`characters`/`character` →
  `character`; `buildings`/`building` → `building`; `props`/`prop` → `prop`;
  `env`/`environment`/`world` → `world`; `sky` → `sky`; `water` → `water`;
  `animation`/`animations`/`anim` → `animation`; anything else → `asset`. The category drives the
  web UI's tabs/filters.

**States and variants.** The Aether filename rules are reused against the asset id (folder name):

| Filename | State | Variant |
| :--- | :--- | :--- |
| `hero.glb` (plain `<name>.glb`) | `default` | `lod0` |
| `hero_lod1.glb` | `default` | `lod1` |
| `hero_attack.glb` / `hero_attack_lod0.glb` | `attack` | `lod0` |
| `hero_run_lod2.glb` | `run` | `lod2` |
| `hero_limbs.glb` / `hero_dismembered.glb` | `default` | `limbs` / `dismembered` |
| unrelated `villain.glb` in the folder | `villain` | `lod0` |

Files with no explicit variant token are treated as `lod0`; `_raw` files are ignored.

**Metadata, previews, renders.** A sibling `<id>.json`, `metadata.json` or `asset.json` in the
folder is parsed into `metadata` (name/kind/placement summary as usual). Sibling `.png`/`.jpg`/
`.jpeg`/`.webp` files in the folder become `previews`; images in a sibling `renders/` folder become
`renders`. `docs` and `builders` stay empty. `.gltf` files are parsed from their JSON (header
analysis works best-effort; broken files keep an `error` field and never crash the index). Audio is
only picked up from the Aether `aether/assets/packs/audio` path.

## Agent workflow / comments

Reviewers can leave comments in the web UI; they are stored inside the same review state file
(`--state`, default `./asset-viewer-state.json`) under `comments`, alongside `viewed`, `status` and
`notes`. A coding agent can read that feedback in three equivalent ways:

1. **Read the state file directly** — the JSON file is written atomically, so it is always a
   complete document. `comments` is either an array of comment objects or a map `id -> object`;
   entries look like:

   ```json
   {
     "id": "c-1798467599",
     "assetKey": "a1-homes/stable",
     "clip": "idle",
     "state": "intact",
     "variant": "lod0",
     "text": "Roof clips through the wall on the +Z side",
     "status": "open",
     "created_at": 1798467599000
   }
   ```

   `clip`, `state` and `variant` are optional context; `status` is `"open"` or `"resolved"`.

2. **`GET /api/comments`** — normalised JSON with asset names looked up from the index:

   ```bash
   curl -s http://127.0.0.1:4173/api/comments            # all comments
   curl -s 'http://127.0.0.1:4173/api/comments?status=open'   # only open ones
   ```

   Response: `{"open":[...],"resolved":[...],"count_open":N,"count_resolved":M}`. With
   `?status=open` the `resolved` array is emptied (and `count_resolved` becomes 0); with
   `?status=resolved` the `open` array is emptied; `?status=all` (or no query) returns both. Each
   item has `id, assetKey, assetName, clip, state, variant, text, status, created_at`.

3. **`GET /api/export`** — Markdown report with a `## Comments` section at the top: all open
   comments first (id, asset name/key, state/variant/clip context, created time, text), then
   resolved comments, followed by the existing progress, notes, status and viewed/clip sections.

```bash
curl -s http://127.0.0.1:4173/api/export -o review-report.md
```

The state file path is printed at startup (`State file: …`). Missing, empty or corrupt comments
data is treated as "no comments" — the API and export never fail because of it. Comments are saved
verbatim by `POST /api/state` together with the rest of the review state.

## Frontend keyboard shortcuts

| Key | Action |
| :--- | :--- |
| `Space` | Play / pause the current animation clip (3D assets). |
| `[` / `]` | Previous / next animation clip. |
| `M` | Mark the current clip (animated assets) or the current asset/audio item viewed. |
| `1`–`9` | Switch to state 1–9 when a 3D asset with multiple states is shown. |
| `R` | Refresh the index (`POST /api/reindex`). |
| `Esc` | Close the lightbox; when the search box is focused, clear the search and blur it. |
| `/` | Focus the search box. |
| `↑` / `↓` | Previous / next item in the filtered list. |

## Troubleshooting

- **Port already in use** — the server tries the next 20 ports automatically and prints which one
  it bound (e.g. `port 4173 is busy; listening on 4174 instead`), or pass `--port 4200`. If all are
  busy it falls back to an OS-assigned port.
- **Missing assets after a merge / new worktree** — press **Refresh index** (`R`) or
  `POST /api/reindex`; the running server re-reads the same roots. Make sure the worktree is under
  `Aether-Game-worktrees/` and contains `aether/assets` (or pass an extra `--root <path>`), and
  that changes were committed/synced in that worktree — the viewer only reads files on disk.
- **Asset shows the wrong copy** — duplicates are resolved by the canonical score (owning pair
  worktree > main > newest); check `all_roots` to see where else the key was found. A copy in the
  owning worktree always wins.
- **State does not persist** — check the `State file:` path printed at startup and that the folder
  is writable (`--state <path>` to move it). A corrupt file is ignored (`{}`) and overwritten on
  the next save.
- **Browser did not open** — use `--no-open` and open the printed URL manually (headless/remote
  Linux has no `xdg-open`).
- **Web UI looks stale after rebuilding** — the `web/` folder is embedded at compile time, so
  rebuild the binary (`cargo build --release`) after frontend changes.
- **Large audio seeking / Range** — single `Range: bytes=...` requests are answered with `206
  Partial Content`; multi-range requests fall back to the full body.
