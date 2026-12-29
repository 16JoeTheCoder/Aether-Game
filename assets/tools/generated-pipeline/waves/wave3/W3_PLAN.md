# Wave 3 execution plan — merged into 8 focused subagents (prepped, not launched)

**Status: PREPPED — DO NOT LAUNCH without Josef's explicit "go wave 3".** All 14 builder lane briefs
(`w3-a.md` … `w3-n.md`) and the gate brief (`w3-o.md`) are written and ready. This plan mirrors the
merged 8-subagent shape used by Wave 2 to respect provider rate limits: **7 double-lane builders +
1 gate/QC**. Same 72 assets, same 14 lane briefs as the source of truth.

| Subagent | Lanes | Folders (disjoint) | Assets |
|---|---|---|---|
| S1 | W3-A + W3-B | `breakables_more_a`, `breakables_more_b` | 8 |
| S2 | W3-C + W3-D | `slapstick_more_a`, `slapstick_more_b` | 8 |
| S3 | W3-E + W3-F | `giant_flora_a1`, `giant_flora_a2` | 8 |
| S4 | W3-G + W3-H | `giant_flora_b1`, `giant_flora_b2` | 8 |
| S5 | W3-I + W3-J | `hero_alt_gear`, `gore_dismember` | 16 |
| S6 | W3-K + W3-L | `festival_a`, `festival_b` | 8 |
| S7 | W3-M + W3-N | `landmarks`, `village_upgrades` | 16 |
| S8 | W3-O | gate/QC over all 14 folders (no new assets) | 0 |

Total **72 assets** + gate report. Launch in two batches (S1–S4, then S5–S8 once the first batch is
under way) to keep the provider request rate under the limit; never more than 8 active subagents and
never more than 3 Vulkan QC windows (`qc_run.sh` slots). Model for all: `opencode-go/deepseek-v4.1-flash#high`.

Each builder still reads only `WAVE_CONTEXT.md`, `ART_STYLE.md`, its two lane briefs, `README.md`, and
the one example generator named in the briefs; writes only its two folders + generators + `_work`
lane dirs; never commits, imports, or edits shared data. The gate reads only `w3-o.md`,
`WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, waits for all 72 assets, validates, renders missing
sheets (max 3 slots), inspects every sheet, and writes `waves/wave3/gate_report.md`.

## Lead steps after the gate (unchanged from Waves 1–2)

1. Resolve rejects (up to 2 rework rounds), re-run the gate.
2. `node assets/tools/generated-pipeline/build-waves-index.mjs` (index + catalog), then
   `node assets/tools/asset-pipeline/check-catalog.mjs`.
3. Locked import + parse after QC slots are idle: `node assets/tools/generated-pipeline/godot-import.mjs --parse`.
4. Gates: `check_asset.mjs`, `verify-glb.mjs --profile vcol`, `parse_check`, smoke `--part=lobby`,
   generation ≤ 4000 ms.
5. Update `ASSET_BIBLE_AETHER.md` + `ASSET_WAVE_HANDOFF.md`, write `waves/wave3/WIRING_MAP.md`
   (hints only: breakables/slapstick props → Dressing pools + breakable/slapstick hooks, giant flora →
   `REGION_POOLS` scenic picks, `hero_alt_gear` → hero animator swap-in / alt cosmetics, `gore_dismember`
   → `DismemberPool`/plate-debris pool, festival props → home-village growth / victory/report-card
   ceremony, landmarks → `dress_region` rare scenic picks, village upgrades → `WorldGenerator.grow` /
   village growth), commit assets by file name, push `nextpass`. No gameplay/wiring code in the asset run.

## Notes specific to Wave 3 prep

- `check_asset.mjs` now lists `hero_alt_gear` in `HERO_GEAR_FOLDERS` (hero budget 450–1850 tris and
  hero saturation allowance); all other Wave 3 folders use the world budget (600–3800) and world
  saturation limit (≤ 0.62). Glow inside world-folder `emissive_slot` nodes must still stay ≤ 0.62
  to pass the folder-wide palette audit (same as Wave 2 `super_nature_b`).
- `wave` in sidecars stays `3`; `check_asset.mjs` accepts 1|2|3.
- `gore_dismember` is stylized/non-gruesome (toy-like chunks, neat cap rings) and uses `place: "floor"`.
- `hero_alt_gear` wearables use `place: "wearable"`, `solid: false`, valid 65-joint UAL bones and
  `attach_offset_m` (verified by `check_asset.mjs`).
- No folder in Wave 3 reuses or modifies any Waves 1–2 folder; all 14 builder folders are new.
