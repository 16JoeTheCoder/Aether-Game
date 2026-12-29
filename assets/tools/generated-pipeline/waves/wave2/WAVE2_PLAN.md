# Wave 2 execution plan — merged into 8 focused subagents (from 15)

Rate-limit adjustment requested by Josef: instead of 15 simultaneous subagents (14 builders + gate),
Wave 2 runs **8 subagents total**: **7 double-lane builders + 1 gate/QC**. Same 69 assets, same 14 lane
briefs (`w2-a.md` … `w2-n.md`) and `w2-o.md` remain the source of truth; each double-lane builder owns
both of its lane folders (disjoint from every other builder) and reads its two lane briefs.

| Subagent | Lanes | Folders (disjoint) | Assets |
|---|---|---|---|
| S1 | W2-A + W2-B | `race_elf`, `race_orc` | 14 |
| S2 | W2-C + W2-D | `race_human`, `race_dwarf` | 13 |
| S3 | W2-E + W2-F | `village_life_a`, `village_life_b` | 8 |
| S4 | W2-G + W2-H | `airfield_a`, `airfield_b` | 8 |
| S5 | W2-I + W2-J | `plane_kit_a`, `plane_kit_b` | 8 |
| S6 | W2-K + W2-L | `super_nature_a`, `super_nature_b` | 8 |
| S7 | W2-M + W2-N | `breakables_pairs`, `slapstick_toys` | 10 |
| S8 | W2-O | gate/QC over all 14 folders (no new assets) | 0 |

Total 69 assets + gate report. Launch in two batches (S1–S4, then S5–S8 once the first batch is
under way) to keep the provider request rate under the limit; never more than 8 active subagents and
never more than 3 Vulkan QC windows (`qc_run.sh` slots). Model for all: `opencode-go/deepseek-v4.1-flash#high`.
Each builder still reads only `WAVE_CONTEXT.md`, `ART_STYLE.md`, its two lane briefs, `README.md`, and
the one example generator named in the briefs; writes only its two folders + generators + `_work`
lane dirs; never commits, imports, or edits shared data. The gate reads only `w2-o.md`,
`WAVE_CONTEXT.md`, `ART_STYLE.md`, `README.md`, waits for all 69 assets, validates, renders missing
sheets (max 3 slots), inspects every sheet, and writes `waves/wave2/gate_report.md`.
