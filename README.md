# Iron Aether Swarm

Godot 4.8-stable stylized superhero open-world survival game — 6 original heroes (Petrel, Tempest, Skein,
Ringwright, Rootcaller, Hexhand) + JARVIS companion, 1–5P co-op, 4 biomes, 8 bosses (Ashen Colossus finale).
Strictly typed GDScript, Jolt Physics, deterministic seeded world generation, host-authoritative networking.
Built from `iron_aether_swarm_pack/`.

## Start here (current docs)

| Read | Why |
| :--- | :--- |
| `AGENTS.md` | Non-negotiables, layout, character rules, unified 6-hero `1/2/X` contract, commands |
| `COOKED_ARMOR_DESIGN.md` | Stage 6d design: per-life armor, cosmetic doneness, report cards, ragdoll comedy |
| `assets/tools/generated-pipeline/waves/ASSET_BIBLE_AND_HANDOFF.md` | Combined asset bible + handoff (Waves 1–3, 213 generated assets — all 3 waves wired in `1fbdf60`) |
| `assets/tools/generated-pipeline/waves/wave1/WIRING_MAP.md`, `wave2/WIRING_MAP.md`, `wave3/WIRING_MAP.md` | Asset wiring tables across Waves 1–3 |
| `PLAN.md` / `HANDOFF.md` / `log.md` / `decision.md` | Evidence, summary, changelog, choices |
| `docs/CREDITS.md` | Attribution for third-party sounds and models |
| `SERVER.md`, `CLONE_SETUP.md` | Dedicated-server deployment; second-machine setup |

**`docs/archive/`** holds superseded snapshots and old prompts — history only, do not follow. Historical
per-pair build logs and evidence live under `assets/tools/asset-pipeline/pairs/` and `.../gate/`.
`iron_aether_swarm_pack/` is the original build pack and pre-catalogued third-party asset reference.

Local prompt and working-note files in the repo root (`FEEL_PASS_PROMPT.md`, `FEEL_PASS_LEFTOVERS.md`,
`DEPLOY_SERVER_PROMPT.md`, `CONTINUE_NEXT_PASS.md`, `JOSEF-PLAYTEST-NOTE.md`, `NEXT_PASS_PROMPT.md`,
`NEXT_PASS_REVISION.md` and the other `*_PROMPT.md` / `STAGE3_BRIEF_COMMON.md` notes) exist only in the
working tree and are untracked — never stage or commit them.

## Quick gates (from repo root)

```bash
npm run sandbox                                                   # flat-plane sandbox arena & tuning lab
npm run dev                                                       # single-player test world (F1-F12)
npm run check                                                     # parse + pacing + all 6 smoke parts
node run.mjs server-test odin                                     # Tempest's Odinforce over a real server (after server:build)
node run.mjs islands                                              # 504 seeds (IslandPlan v3)
godot --headless --path aether res://tools/respawn_check.tscn     # Stage 0 respawn/load-in safety
godot --headless --path aether res://tools/sandbox_check.tscn     # Stage 1 sandbox verification
godot --headless --path aether res://tools/feel_pass_check.tscn   # Feel Pass stages 2-7 verification
(cd assets && node tools/asset-pipeline/check-catalog.mjs)        # CATALOG OK
```

## Concurrent asset / gameplay sessions

The asset-generation session and the gameplay lead session share this working tree:

- Assets own `aether/assets/models/generated/<new folders>/`, wave generators, `generated_assets.json`,
  `asset_catalog.json`, `GENERATED_ASSETS.md`, QC and `waves/wave*/` handoff files.
- Gameplay owns `aether/scripts/**`, `aether/scenes/**`, `aether/data/*.json`, `aether/tools/**`.
- Commit by file name only (never `git add -A`); never stage/commit/revert the other session's files.
- Imports are serialized (one `--import` per project at a time — correctness, not a concurrency cap).
  Renders, QC, reels and captures go through the machine-wide `gdq` queue (`gdq --path aether ...`,
  `gdq exec gpu|cpu -- ...`, or the `qc_run.sh`/`qc_batch.sh` wrappers): start every independent job
  together and let `gdq` fill the RTX 3060 by real GPU/VRAM/RAM/CPU room. No project slot locks and no
  fixed subagent/render cap; `VIP=1` only for a timing run that must be alone; `gdq status` shows the queue.
