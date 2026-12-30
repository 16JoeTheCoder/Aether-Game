# Archived docs — historical only

These files are kept for history and evidence. **Do not follow their instructions or treat their state
tables as current.** They describe earlier `main` snapshots, the 15-worktree pair build, and completed
passes.

Current source of truth lives at the repo root:

- `README.md` — entry point / doc map
- `AGENTS.md` — non-negotiables, layout, character rules, commands
- `CONTINUE_NEXT_PASS.md` — current branch state and next move
- `NEXT_PASS_PROMPT.md` + `NEXT_PASS_REVISION.md` — next-pass spec (revision wins)
- `COOKED_ARMOR_DESIGN.md` — Stage 6d design
- `assets/tools/generated-pipeline/waves/ASSET_BIBLE_AND_HANDOFF.md` — current asset bible + handoff
- `PLAN.md`, `HANDOFF.md`, `log.md`, `decision.md`, `SERVER.md` — evidence, summary, history, choices, server

Archived here:

| Path | Why it is archived |
| :--- | :--- |
| `PICKUP.md` | Old repo index for the post-worktree-merge `main` snapshot; replaced by `README.md` + `CONTINUE_NEXT_PASS.md` |
| `WIRINGPASS.md` | Wiring handoff for that same snapshot; most items are implemented |
| `CODE_PASSES.md` | Pass 0–12 roadmap superseded by the next-pass prompt/revision |
| `HANDOFF_PASS1A.md` | Pass 1A assets → Pass 1B scaffold handoff; completed |
| `asset_bible/` | 2026-12-28 snapshot bible tied to the 15-worktree layout (paths no longer exist); superseded by `ASSET_BIBLE_AND_HANDOFF.md` and the `waves/wave*/WIRING_MAP.md` files |

The per-pair build logs under `assets/tools/asset-pipeline/pairs/` and `assets/tools/asset-pipeline/gate/`
are also historical evidence (some contain asset-authoring tables still useful when reworking old
models), not active build instructions.
