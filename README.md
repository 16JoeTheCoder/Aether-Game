# Iron Aether Swarm

Godot 4.8-stable stylized superhero open-world survival game — Iron Man archetype hero + JARVIS companion,
1–5P co-op, 4 biomes, Ashen Colossus boss. Strictly typed GDScript, Jolt Physics, deterministic seeded
world generation, host-authoritative networking. Built from `iron_aether_swarm_pack/`.

## Start here (current docs)

| Read | Why |
| :--- | :--- |
| `AGENTS.md` | Non-negotiables, layout, character rules, commands |
| `CONTINUE_NEXT_PASS.md` | Current branch state and next move |
| `NEXT_PASS_PROMPT.md` + `NEXT_PASS_REVISION.md` | Next-pass work order (**revision wins**) |
| `DEPLOY_NEXT_PASS_PROMPT.md` | Paste-ready lead-session kickoff (Opus lead + Sonnet builders + Haiku playtesters) |
| `COOKED_ARMOR_DESIGN.md` | Stage 6d design: per-life armor, cosmetic doneness, report cards, ragdoll comedy |
| `assets/tools/generated-pipeline/waves/ASSET_BIBLE_AND_HANDOFF.md` | Current asset bible + handoff (Waves 1–2, 141 assets) |
| `assets/tools/generated-pipeline/waves/wave1/WIRING_MAP.md`, `wave2/WIRING_MAP.md` | Asset wiring tables for the gameplay pass |
| `assets/tools/generated-pipeline/waves/WAVE3_QUEUE.md`, `waves/wave3/W3_PLAN.md` | Wave 3 status (prepped, queued) and 8-subagent plan |
| `PLAN.md` / `HANDOFF.md` / `log.md` / `decision.md` | Evidence, summary, changelog, choices |
| `SERVER.md`, `CLONE_SETUP.md` | Dedicated-server deployment; second-machine setup |

**`docs/archive/`** holds superseded snapshots and old prompts — history only, do not follow. Historical
per-pair build logs and evidence live under `assets/tools/asset-pipeline/pairs/` and `.../gate/`.
`iron_aether_swarm_pack/` is the original build pack and pre-catalogued third-party asset reference.

## Quick gates (from repo root)

```bash
godot --headless --path aether --import
godot --headless --path aether res://tools/parse_check.tscn        # PARSE CHECK total=N failed=0
(cd assets && node tools/asset-pipeline/check-catalog.mjs)        # CATALOG OK
godot --headless --path aether res://tools/smoke_test.tscn        # --part=lobby|world|fight|ends
node run.mjs islands                                              # 504 seeds
npm run check                                                     # parse + pacing + smoke
```

## Concurrent asset / gameplay sessions

The asset-generation session and the gameplay lead session share this working tree:

- Assets own `aether/assets/models/generated/<new folders>/`, wave generators, `generated_assets.json`,
  `asset_catalog.json`, `GENERATED_ASSETS.md`, QC and `waves/wave*/` handoff files.
- Gameplay owns `aether/scripts/**`, `aether/scenes/**`, `aether/data/*.json`, `aether/tools/**`.
- Commit by file name only (never `git add -A`); never stage/commit/revert the other session's files.
- Only one `godot --headless --path aether --import` at a time; visual QC uses the shared 3-slot
  `/tmp/aether_qc_*.lock` queue.
