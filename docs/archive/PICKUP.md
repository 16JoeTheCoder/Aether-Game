# PICKUP — repo index (single checkout on `main`)

All asset branches and worktrees have been merged into `main` and removed. Start here:

| Read | Why |
| :--- | :--- |
| **`WIRINGPASS.md`** | Current state of main, what is wired vs not, file map for the wiring pass and for every `CODE_PASSES.md` pass. |
| **`CODE_PASSES.md`** | Gameplay roadmap Pass 0–12 (supersedes older briefs on bosses/heroes/survival/raids). |
| **`AGENTS.md`** | Non-negotiables, layout, character rules, commands. |
| `docs/asset_bible/00_INDEX.md` | Asset bible index (wiring spec, QA register, per-family specs). |
| `asset-viewer/README.md` | 3D asset viewer + comments workflow (`./asset-viewer/run.sh` from repo root). |
| `assets/tools/asset-pipeline/pairs/<pair>/` | Per-pair builder, validator, renders and notes (`log.md`, `decision.md`, `QWEN_NOTES.md`). |

Per-pair handoff notes live next to their tools in `assets/tools/asset-pipeline/pairs/<pair>/` (and
`assets/tools/asset-pipeline/gate/` for the gate pair).
