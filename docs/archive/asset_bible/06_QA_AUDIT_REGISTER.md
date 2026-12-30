# 06 — Visual QA Audit Register (Wave 1 + early Wave 2 render sets)

Part of the **Aether-Game Asset Bible**. This is the register of the lead's **visual quality audit** (5 read-only reviewers + lead spot-checks of crops) of the Wave 1 / early Wave 2 render sets across `gate` (+ `d-creatures`), `e1-dwarves`, `a1-homes`, `a2-civic`, `b1-work-a`, `b2-work-b`, `c1-faith-a`, `c2-defence`, `f1-world-a`, `f2-world-b`, plus the later `f3-sky` / `f3-water` sets. **Validators PASS on every pair** — this register records what the *pixels* look like, because a green validator is a contract/budget check, not a visual gate.

Snapshot: 2026-12-28 ~20:57 WIB. Worktree branches are **not merged to `main`** at snapshot time.

---

## 1. Methodology & caveats

| Item | Detail |
| :--- | :--- |
| Method | 5 read-only reviewers inspected committed render sets per pair (`renders/*_quad.png` LOD0 + LOD1, iso/continuity strips where present); lead opened crops/zooms to confirm findings (`/tmp/opencode/qa/`, `/tmp/opencode/qa_crops/`) and spot-checked FATAL/NEEDS-DETAIL calls. Product code was not edited by reviewers. |
| States reviewed | Wave 1 sets: `under_construction / intact / damaged / destroyed` (+ LOD1) for buildings, standing quad + LOD1 + dismembered + 9× clip strips for creatures, quad + LOD2 + 12× clip strips for dwarves, single-state props/landmarks. |
| **Dwarf caveat** | The dwarf review was run on **pre-round-2** renders; the lead then opened the **round-2** renders (`a7b93d7` + regenerated PNGs) and **verified the floating pauldron shards are still visible** for `dwarf_miner`, `dwarf_guard`, `dwarf_smith` (clavicle-skinned shoulder wraps moved to upperarm in round 2 did not eliminate them). Qwen is quota-dead; **DeepSeek takeover in progress** in `e1-dwarves`. |
| **Creature caveat** | Creatures (`d-creatures`) were reviewed on the **final 20:19 pass** (12 stages × quad/LOD1/dismembered + 108 clip strips; bull/stag/fox/husky s1–s3). They are PASS except dismembered cut faces/caps/threads (all 12) and bull coat/eyes (MINOR). |
| Render evidence | 12 stage standing renders + 12 LOD1 + 12 dismembered quads + 108 clip strips (`9 clips × 12 stages`) = **144 PNGs** in `gate/assets/tools/asset-pipeline/pairs/d-creatures/renders/`; **25 PNGs** in `gate/assets/tools/asset-pipeline/gate/renders/` (9 `house_01` + 16 `wolf*`); **84 PNGs** in `e1-dwarves/.../renders/` (6 quad + 6 LOD2 quad + 72 clip strips). |
| Render counts per pair | a1 83 · a2 36 · b1 26 · b2 44 · c1 38 · c2 64 · f1 16 · f2 35 · f3-sky 20 · f3-water 31 · gate 25 + creatures 144 · e1 84. |
| Not audited (**builder-reported PASS — unaudited**) | Wave 2 / deferred assets that landed after the visual audit round: `a1-homes` **stable, bathhouse, library**; `b2-work-b` **windmill, sawmill, mine_cart**; `c1-faith-a` **crypt, graveyard, ruined_castle**; `f2-world-b` Wave 2 seven objects (**rock_arch, giant_roots, crystal_field, campsite, beast_nest, bone_pile, dwarf_workbench**); `f3-sky` 9 sky props (§1 of doc 05); `f3-water` WIP 10 water props (doc 05 §2); `b1-work-a` **refinery** (built after the forge/mine pass; see MINOR row); `a2-civic` **storehouse** (intact front passes; destroyed is FATAL row). |
| Status vocabulary | **fix pending** = confirmed defect, queued; **in progress** = takeover worker actively editing worktree; **builder-reported PASS unaudited** = passes validators + builder inspection, no lead/reviewer pass yet. |
| Verdict definitions | **FATAL** — placeholder read (floating parts, sails/tray/billboard motifs, destroys credibility at game camera); must be fixed before ship. **NEEDS DETAIL** — usable silhouette but visibly under-authored at typical viewing distance/LOD1; next fix round. **MINOR** — polish only (palette, contrast, close-up read). **PASS** — ship-ready at the peak bar (minor notes recorded elsewhere). |
| Evidence archives | `/tmp/opencode/qa/` (creature crops `bull_s1_*.png`, `stag_s1_*.png`, `fox_s1_*.png`, `husky_s1_*.png`, `wolf_dis_zoom.png`, `house_destroyed_zoom.png`) and `/tmp/opencode/qa_crops/` (`house_destroyed`, `wt_destroyed_bl/tl`, `gh_destroyed_bl`, `gh_intact_tl`, `wc_destroyed_bl`, `lair_easy_bl/tr`, `church_destroyed_bl`, `chapel_destroyed_bl`, `church_intact_bl/tl`, `rchurch_bl/tr`, `shrine_tl`, `waypoint_bl`, `depot_broken_tl`, `bridge_stone_bl`, `btr_bl`, `bh_destroyed_iso`, `bh_dmg_side`, `bh_intact_front/side`). These are scratch crops, not deliverables. |

---

## 2. Branch / status snapshot

| Worktree | Branch | HEAD | Working tree (excl. untracked `deepseek.md`/`qwen.md`) | Validator | verify-glb `--profile vcol` | Renders | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- | ---: | :--- |
| `gate` | `gate/house-wolf` | `6021b39` | **3 modified** (`build_house_01.mjs`, `aether/.../house_01/house_01.json`, `assets/.../house_01/house_01.json`) | `validate_gate.mjs` **190/190 PASS**; creatures **748/748 PASS** | gate **12/12**, creatures **48/48** | 25 + 144 | **takeover worker in progress** reworking `house_01_destroyed`; creatures final at 20:19 pass |
| `e1-dwarves` | `pass1/e1-dwarves` | `a7b93d7` | **10 modified** (`probe_pose.mjs`, `probe_shards.mjs`, 8 round-2 PNGs: elder/miner/guard/smith quad + lod2_quad) | `validate_dwarves.mjs` **522/522 PASS** (checks_failed 0, pass true) | **18/18** | 84 | **takeover worker in progress** (DeepSeek); Qwen died on quota before final inspection/log |
| `a1-homes` | `pass1/a1-homes` | `809ada7` | clean (9 houses: wave1 6 + wave2 3) | 864/864 PASS (wave1 6 + wave2 3) | 72/72 | 83 | round-3 rework done; gate 190/190 |
| `a2-civic` | `pass2/a2-civic` | `c2e7a96` | clean (4 assets: elder_hall, tavern, healer_hut, storehouse; refinery NOT built here) | 568/568 PASS (4 × 142) | 32/32 | 36 | destroyed states still FATAL (tavern/elder_hall/storehouse) |
| `b1-work-a` | `pass1/b1-work-a` | `8258b10` | clean (forge, aether_mine, refinery) | 278/278 PASS | 24/24 | 26 | lead-review polish applied to forge + aether_mine |
| `b2-work-b` | `pass2/b2-work-b` | `2add959` | clean (workshop, market_stalls, granary + W2 windmill, sawmill, mine_cart) | 788/788 PASS (445 Wave 1 + 146 windmill + 149 sawmill + 48 mine_cart) | 42/42 | 44 | W2 assets unaudited |
| `c1-faith-a` | `pass1/c1-faith-a` | `4932151` | clean (church, chapel, bell_tower + W2 crypt, graveyard, ruined_castle) | 676/676 PASS | 36/36 | 38 | W2 assets unaudited |
| `c2-defence` | `pass2/c2-defence` | `16c0b95` | clean (watchtower, wall_straight, wall_corner, gate_house, gate_leaf, barricade_stakes, barricade_cheval, barricade_cart) | 769/769 PASS (484 + barricades) | 64/64 | 64 | barricades were a W3 follow-up; destroyed states flagged |
| `f1-world-a` | `pass2/f1-world-a` | `e9a1140` | clean (dwarf_shrine, 4 props, 3 outposts, ruined_church, village_dwarf) | 259/259 PASS | 26/26 | 16 | COMPLETE; `village_dwarf` 146 114/150 000 tris, 60 colliders |
| `f2-world-b` | `pass2/f2-world-b` | `51610f7` | clean (lairs ×3, landmarks ×4, waypoint, bridges ×2, well, icons/portraits + W2 7 objects) | 707/707 PASS | 36/36 | 35 | `lair_easy` FATAL (kept from Qwen pass) |
| `f3-sky` | `pass2/f3-sky` | `b33af83` | clean | 720/720 PASS | 18/18 | 20 | builder-reported PASS; **unaudited** by visual reviewers |
| `f3-water` | `pass2/f3-water` | `3f4bd8c` (11 commits, pushed; was `0229d79` + 3 untracked dirs at 20:56 WIB) | clean after worker commit series (20:58–21:01 WIB) | 524/524 PASS | 20/20 | 31 | **WIP during audit → committed + pushed post-snapshot; still visually unaudited** — see doc 05 §2 |
| `transition-audio` | `pass2/transition-audio` | `9ddb733` | clean | SFX QC **11/11 PASS** | n/a | 11 previews | not wired |

> **Key caveat:** every pair's validator and `verify-glb` are **PASS** (including `gate` 190/190 committed at `6021b39` for a `house_01_destroyed` that is visually **FATAL**, and `e1` 522/522 for dwarves with floating pauldron shards). Validators enforce contract, budgets, bounds, metadata, scene shape, sidecars and render PNG validity — they do not judge art quality. The visual audit is the ship gate.

---

## 3. Register — FATAL

| # | Asset / State(s) | Verdict | Evidence / defect | Concrete fix | Status / owner |
| :---: | :--- | :---: | :--- | :--- | :--- |
| F1 | **gate `house_01_destroyed`** (LOD0 + LOD1; inspect `house_01_destroyed_quad.png` / `_iso.png`) | **FATAL** | A-frame floating roof sails standing as flat triangles; upright wall/door/post remnants that read as unbroken boxes; rubble unsooted bright white; plain tan roof panels (not weathered red-brown tile) | Replace A-frame sails with grounded collapsed roof planes leaning 20–45° on stubs/rubble (tile side up, charred underside, jagged edges, broken rafters); cut/lower wall stubs + break the door/post out of the vertical; soot-grade + size-grade rubble (charcoal near scorch, grey mid, chips); regrade roof panels to weathered tile palette; rebuild → import → `validate_gate.mjs` 190/190 → re-render destroyed quad/iso (+LOD1) | **in progress** — takeover worker; gate tree has uncommitted `build_house_01.mjs` + `house_01.json` edits |
| F2 | **a2 `tavern_destroyed`** | **FATAL** | Floating slab + beam; chimney sail fins; little/absent collapsed roof read (same system motif as a1 round-2) | Author proper destroyed recipe: grounded collapsed roof planes resting on wall stubs/rubble with charred rafters; delete floating slab/beam (re-seat on rubble or remove); replace chimney fins with a snapped chimney stump (soot gradient, jagged rim); grade rubble; keep colliders/footprints; re-render destroyed LOD0 + LOD1 | **fix pending** — a2 owner (`build_tavern.mjs` / shared `lib_civic_parts.mjs`) |
| F3 | **a2 `elder_hall_destroyed`** (+ LOD1) | **FATAL** | Same floating slab / beam / chimney sail-fin pattern in LOD0; **LOD1 shows upright sail planes and a floating beam** | Same shared destroyed rework as F2; LOD1 must use grounded collapsed roof slabs/stubs (no upright triangles, no unsupported beam); check LOD1 silhouette matches LOD0 ruin; re-render destroyed LOD0 + LOD1 | **fix pending** — a2 owner |
| F4 | **a2 `storehouse_destroyed`** (+ LOD1) | **FATAL** | Same destroyed-state defects in LOD0; **LOD1 carries a full-height flat billboard board** standing upright (reads as a sign, not a ruin wall) | Shared destroyed rework; replace LOD1 billboard with low jagged wall stubs / leaning roof plane; re-render destroyed LOD0 + LOD1 | **fix pending** — a2 owner |
| F5 | **c2 `watchtower_destroyed`** (+ LOD1) | **FATAL** | Destroyed tower reads as a tray/box; **LOD1 is an open dark tray with hovering posts** (floating post blocks) | Rework destroyed: stump + corner fragment with visible stone bond, ash pit, grounded board/tile heaps, rafters and flat fallen roof panels resting on rubble; LOD1 = closed low stump + grounded slab heaps, no open tray, no hovering posts; re-render destroyed LOD0 + LOD1 | **fix pending** — c2 owner (`build_watchtower` / `lib_def.mjs`) |
| F6 | **c2 `gate_house_destroyed`** | **FATAL** | Hollow box stubs (open shells) + floating beams | Replace hollow stubs with solid stepped wall stubs (closed tops, bonded stone), seat split lintel/voussoirs/beams on rubble (no float), add tile/rubble scatter; re-render destroyed LOD0 + LOD1 | **fix pending** — c2 owner |
| F7 | **f2 `lair_easy`** | **FATAL** | Green blobby boulders (moss/rock balls), floating bars, disc stack (reads placeholder) | Rebuild to the `lair_hard`/`lair_deadly` bar: fractured basalt/mossy rock masses with per-face tone (not spheres), grounded boulder field / berms; remove floating bars (seat or delete); replace disc stack with authored rock shelf/totem; keep budget 15 000 / existing LOD1 policy (672 currently) and colliders; re-render quad + LOD1 | **fix pending** — f2 owner (`build_lairs.mjs easy`) |
| F8 | **e1 `dwarf_miner`, `dwarf_guard`, `dwarf_smith`** (round-2 renders, quad + LOD2) | **FATAL** | Floating pauldron shards at/near head/shoulder height visible in **round-2** renders (clavicle-skinning move to upperarm did not cure it); plus miner identity weak (bleached tunic no longer reads), guard face, smith palette muddy | Re-skin/rebind the shoulder wraps so they follow the upperarm/shoulder joint and cannot float in idle/walk/cower/stride extremes (use `probe_shards.mjs` numeric check across clips); restore miner identity (tunic hue/value contrast, helmet/beard read), strengthen guard face read, clean smith palette/contrast; rebuild → import → validate 522/522 → re-render quads + LOD2 + strips → commit per look | **in progress** — DeepSeek takeover in `e1-dwarves` (10 modified files: probe scripts + 8 round-2 PNGs; Qwen quota-dead) |

---

## 4. Register — NEEDS DETAIL

| # | Asset / State(s) | Verdict | Evidence / defect | Concrete fix | Status / owner |
| :---: | :--- | :---: | :--- | :--- | :--- |
| N1 | **a1 `house_gabled_town`** (destroyed/damaged, LOD0/LOD1) | NEEDS DETAIL | Post-round-3: destroyed rework helped, but roof-plane/remnant fidelity + rubble grading below peak bar at close/quad range | Tune collapsed roof planes (tile tone, broken edges, charred rafters) and grade rubble darker near scorch; verify LOD1 palette matches LOD0; re-render changed states | **fix pending** — a1 owner |
| N2 | **a1 `house_timber_hall`** (destroyed/damaged) | NEEDS DETAIL | Same as N1 (round-3 rework delivered collapsed planes + graded rubble; still under peak detail) | Same as N1; check LOD1 roof tone drift | **fix pending** — a1 owner |
| N3 | **a1 `house_townhouse`** (borderline; destroyed) | NEEDS DETAIL (borderline) | Near PASS threshold; destroyed roof/rubble read thin at distance | Light detail pass: one more grounded roof plane/beam cluster + soot gradient; confirm on re-render | **fix pending** — a1 owner |
| N4 | **a1 `house_longhouse`**, **`house_cottage_small`**, **`house_farmhouse_l`** (destroyed; damaged where applicable) | NEEDS DETAIL | Destroyed remnant/roof heaps and rubble grading read simple next to intact detail; farmhouse L is heavy/busy in places | Same collapsed-roof/rubble recipe polish; keep inside 15k budgets (farmhouse intact 14 940, longhouse intact 11 946 — headroom varies) | **fix pending** — a1 owner |
| N5 | **a2 `healer_hut_destroyed`** | NEEDS DETAIL | Destroyed read thin / under-authored relative to intact herb-garden detail (less severe than tavern/elder hall/storehouse) | Add grounded collapsed roof/rafters + herb/kiln rubble dressing; grade soot; check LOD1 | **fix pending** — a2 owner |
| N6 | **b2 `market_stalls`** (all states, esp. destroyed/LOD1) | NEEDS DETAIL | Stall cloth reads flat/plain, frames sparse; destroyed state loses stall identity | Cloth folds/drape shading, frame bracing + goods variation; destroyed: grounded collapsed canopies on broken posts; LOD1 colour/outline cue | **fix pending** — b2 owner |
| N7 | **b2 `granary`** (destroyed + LOD1; cupola/plinths) | NEEDS DETAIL | Destroyed reads flat; LOD1 simple; cupola/plinths under-detailed (granary polish was mid-flight before wrap) | Finish cupola/plinths, destroyed collapsed roof + grain spill/rubble grading, LOD1 damage cue | **fix pending** — b2 owner |
| N8 | **b2 `workshop`** | NEEDS DETAIL | Weakest of the b2 Wave 1 set per summary: sparse rear/side, tools/anvil read simple | Add bench/tools/water trough/timber stack detail and rear-wall interest; destroyed: grounded roof/wall heaps; verify LOD1 | **fix pending** — b2 owner |
| N9 | **c1 `church` / `chapel` / `bell_tower` destroyed + LOD1** | NEEDS DETAIL | Destroyed/LOD1 read **flat beige/blue** blocks; `church_destroyed` roof pleats read as a **pleated-card** fan; LOD1 gable/roof outlines simple slabs, windows colour patches | Deepen destroyed palette (soot/charcoal, cooler stone mid-tones, remove flat beige), replace pleated-card roof remnant with grounded broken roof planes/heaps, add ragged stub tops + rubble gradation on LOD1 with darker roof/breach patches | **fix pending** — c1 owner |
| N10 | **c2 `wall_corner_destroyed`** | NEEDS DETAIL | Destroyed bastion rim still reads simple/clean; breach rim stones/tiles sparse | Add jagged rim stone course, snapped finial remnant, tile + rubble scatter at breach; re-render | **fix pending** — c2 owner |
| N11 | **c2 `gate_house_intact` / `gate_house_damaged`** | NEEDS DETAIL | Portcullis/arch read weak at quad distance (bars/thin arch silhouette); damaged arch not legible enough | Thicken/segment portcullis bars + raise contrast; strengthen voussoir/keystone relief + broken ring in damaged; re-render intact + damaged LOD0/LOD1 | **fix pending** — c2 owner |
| N12 | **c2 `barricade_cart_damaged`**, **`barricade_cart_destroyed_lod1`** | NEEDS DETAIL | Damaged cart reads under-detailed; destroyed LOD1 is a box stand-in | Add damaged paint/plank break/broken axle details; author a simple collapsed-cart LOD1 silhouette (no plain box) | **fix pending** — c2 owner |
| N13 | **f1 `ruined_church_lod1`** | NEEDS DETAIL | LOD1 tower/nave walls read smooth kit panels; simplified sagging roof wedge | Add ragged brick patches/breach cue + roof-bay break silhouette to LOD1; keep budget | **fix pending** — f1 owner |
| N14 | **f1 `outpost_supply_depot`** rear wall (broken + rebuilt states) | NEEDS DETAIL | Rear wall plain/sparse from behind views (broken/rebuilt) | Add rear bracing/plank patches/crates/hoist detail + rear wall weathering; re-render broken + rebuilt | **fix pending** — f1 owner |
| N15 | **f1 `dwarf_shrine_ruined_stone`** (render note) | NEEDS DETAIL note | Renders as **intact** stone (not ruined) in `dwarf_shrine_ruined_stone_quad.png` / `dwarf_shrine_side_diag.png` — naming vs state mismatch to resolve | Either author ruin cuts/rubble for the `ruined_stone` state or rename/re-purpose the render as intact; confirm intended state list | **fix pending** — f1 owner |
| N16 | **f2 `waypoint_light_pillar`** | NEEDS DETAIL | Plain shaft/additions weak vs landmark bar; light sheath reads basic | Add shaft banding/glyph relief + dais detail; strengthen graded light-sheath contrast/facets; re-render (no `--vcol`) | **fix pending** — f2 owner |
| N17 | **f2 `bridge_stone_arch`** | NEEDS DETAIL | At 19 896/20 000 tris but stone blocks read uniform; LOD1 coarse arch ring | Per-stone tone/variation + mortar seam accents on arch ring/parapets; acceptable LOD1 for distance but add ring silhouette cue if budget allows | **fix pending** — f2 owner |
| N18 | **gate/d-creatures — all 12 `*_dismembered_quad.png`** (bull/stag/fox/husky × s1–s3) | NEEDS DETAIL | Cut faces/caps read like capped cylinders/threads; stump caps visible in dismembered proof | Hide caps inside body mass or grade cut-face colours (flesh/bone rings, darker rims) and remove visible thread/rod artifacts; re-render 12 dismembered quads | **fix pending** — gate/creatures owner |
| N19 | **gate/d-creatures — `bull_mutated` s1–s3** | NEEDS DETAIL (minor) | Coat reads flat/plain and eyes weak; rest of bull passes | Strengthen 3-tone coat contrast/markings, darken/define eyes + brow; keep mutation flush at clip extremes; re-render bull quads/LOD1/strips | **fix pending** — gate/creatures owner |
| N20 | **e1 `dwarf_miner` identity / `dwarf_smith` palette** (pre-takeover review) | NEEDS DETAIL | Miner tunic/identity weak, smith palette muddy (overlaps F8 takeover scope) | Fold into F8 takeover fix (identity + palette), then re-review all 6 looks | **in progress** — e1 takeover |

---

## 5. Register — MINOR

| # | Asset / State(s) | Verdict | Evidence / defect | Concrete fix | Status / owner |
| :---: | :--- | :---: | :--- | :--- | :--- |
| M1 | **b1 `forge`** (back panels; destroyed roof colour; LOD1) | MINOR | Rear/back panels plain; destroyed roof remnant slightly off-palette; LOD1 simplified | Rear-panel trim/rivets, match destroyed roof to weathered grade, LOD1 colour cue | fix pending — b1 owner (polish only) |
| M2 | **b1 `refinery`** (back panels; destroyed roof; LOD1) | MINOR | Same: rear wall plain, destroyed roof tone; LOD1 rich/tight (7 218–7 407 tris); damaged 14 904/15 000 (96 headroom) | Rear pipe/valve detail; roof tone; watch budget on any addition | fix pending — b1 owner |
| M3 | **a1 all six houses — LOD1 destroyed palette** | MINOR | LOD1 roof/destroyed tones drift lighter/pinker than LOD0 (gltfpack vertex-colour averaging) | Darken LOD1 roof/destroyed palette source colours to compensate | fix pending — a1 owner |
| M4 | **c1 damaged states close-up / card fans** | MINOR | Damaged states look fine at distance, thin up close; roof-card fans visible in places | Extra damaged debris/rafters + tone variation at breach; soften card-fan silhouettes | fix pending — c1 owner |
| M5 | **c2 `wall_corner_damaged`** | MINOR | Breach holes read too clean | Jagged hole edges + stone/rubble spall around breach | fix pending — c2 owner |
| M6 | **f1 `prop_barricade`** | MINOR | Reads as butter-yellow blocks | Darker weathered wood/iron grade | fix pending — f1 owner |
| M7 | **f1 outposts (watchpost/signal/depot)** | MINOR | Plain panels on outpost bodies | Add plank seams/bolts/weathering strips | fix pending — f1 owner |
| M8 | **f2 `lm_ash_rift`** | MINOR | Shaft reads plain in places; glow rune bars ok | Add rune/banding detail on shaft faces; keep `--vcol`-off glow contract | fix pending — f2 owner |
| M9 | **f2 `well`** | MINOR | White paving stones read bright/clean | Darken/grey-grade paving + moss/dirt variation | fix pending — f2 owner |
| M10 | **f2/d-creatures crystal saturation** | MINOR | Mutation crystals slightly under-saturated in some stages (v3 ramps improved) | Nudge ramp saturation/emissive trim if re-touched | fix pending — gate/creatures owner |
| M11 | **e1 `dwarf_matron`** | MINOR | White bodice / neck rings read too bright/clean | Tone bodice/neck-ring palette toward cloth/stone | fix pending — e1 owner |
| M12 | **e1 `dwarf_elder`** | MINOR | Mantle reads flat/simple | Add mantle fold/trim shading | fix pending — e1 owner |
| M13 | **e1 `dwarf_farmer`** | MINOR (PASS with minor) | Bib reads plain | Bib tone/stitch variation | fix pending — e1 owner (low priority) |
| M14 | **b2 `granary` / `market_stalls` etc. minor notes (merged from summaries)** | MINOR | Flat-shaded pack tile banding (c1/c2 kit), slight palette drift in LOD1, tight budgets on several intact states | Fold into NEEDS DETAIL passes; no separate work item | merged — pair owners |

---

## 6. PASS / ship-ready list

Lead-verified PASS states at the audit HEADs (minor notes above may still apply):

| Pair | PASS / ship-ready assets & states | Notes |
| :--- | :--- | :--- |
| **b1-work-a** | `aether_mine` (all states, destroyed verified PASS after lead-review polish); `forge` intact/UC/damaged (polish notes only on destroyed roof colour/back panels) | destroyed forge/aether_mine = "no sails" after polish; `refinery` unaudited |
| **a2-civic** | **Intact fronts** of `storehouse`, `elder_hall`, `healer_hut`, `tavern` (UC/damaged also read, per pair PICKUP "visually passed" before lead audit) | destroyed states of tavern/elder_hall/storehouse FATAL; healer_destroyed NEEDS DETAIL |
| **gate** | `house_01` **UC / intact / damaged / intact_lod1**; `wolf_mutated` **everything** (standing quad, iso, side, LOD1, limbs, dismembered, 9 clip strips) | destroyed `house_01` FATAL (takeover); wolf base body remains the pack's 1 962-tri faceted mesh (contract: no remesh) |
| **gate / d-creatures** | **12 standing quads + 12 LOD1 + 108 clip strips** for **stag, fox, husky** (s1–s3); **bull** stands PASS with MINOR coat/eyes; all 12 stage validators 748/748; 48/48 vcol | dismembered cut faces/caps/threads NEEDS DETAIL across all 12 |
| **c1-faith-a** | `church` **UC + intact**; `chapel` **intact / damaged / destroyed**; `bell_tower` **intact** | destroyed/LOD1 flat beige/blue NEEDS DETAIL; church destroyed pleated-card roof NEEDS DETAIL; crypt/graveyard/ruined_castle unaudited |
| **c2-defence** | `watchtower` **UC / intact / damaged**; `wall_straight` **all 4 states**; `wall_corner` **intact**; `gate_leaf` **all states**; `barricade_stakes` + `barricade_cheval` all states; `barricade_cart` **intact + destroyed (LOD0)** | watchtower destroyed FATAL; gate_house destroyed FATAL; wall_corner destroyed & gate_house intact/damaged NEEDS DETAIL; cart damaged/destroyed LOD1 NEEDS DETAIL |
| **f1-world-a** | `ruined_church` **LOD0** (29 933/30 000 tris, 8 colliders); `outpost_watchpost` + `outpost_signal_post` (broken/rebuilt); 4 props (`prop_lantern_post`, `prop_banner_post`, `prop_well`, `prop_barricade` with M6); `village_dwarf` (layout 146 114/150 000, 60 colliders) | `dwarf_shrine` renders intact (N15); depot rear wall N14; ruined_church LOD1 N13; village layout has no terrain/road mesh by design |
| **f2-world-b** | `lair_hard`, `lair_deadly`; 4 landmarks (`lm_sunlit_wilds`, `lm_basalt_canyons`, `lm_crystal_highlands`, `lm_ash_rift` minor); `bridge_timber_rope`; `icons` + 3 `boss_portraits` cards | `lair_easy` FATAL; waypoint + bridge_stone_arch NEEDS DETAIL; Wave 2 seven objects unaudited |
| **e1-dwarves** | `dwarf_elder`, `dwarf_farmer` (minor notes) — **pre-takeover PASS**; re-confirm after takeover | miner/guard/smith FATAL in round-2; matron/elder/farmer MINOR |
| **f3-sky** | Builder-reported PASS 720/720 / 18/18 / 20/20 — **unaudited** by the visual reviewers; no FATAL reported by builder | see doc 05 §1 |
| **f3-water** | WIP active worker — **unaudited**; builder log says all 10 render inspections "OK" | see doc 05 §2; no commits yet |
| **transition-audio** | SFX QC PASS 11/11, waveform previews inspected PASS; not wired | see doc 05 §3 |

---

## 7. Wave 2 / not-yet-audited assets (builder-reported PASS unaudited)

| Pair | Assets | Validator / verify | Renders | Status |
| :--- | :--- | :--- | ---: | :--- |
| `a1-homes` | `stable`, `bathhouse`, `library` (23 commits beyond round-3; 864/864 includes 288 Wave 2 checks) | 864/864, 72/72 | inside 83 | builder-reported PASS unaudited |
| `b2-work-b` | `windmill`, `sawmill`, `mine_cart` | 788/788 (146 + 149 + 48), 42/42 | 18 new quads + 2 continuity strips inside 44 | builder-reported PASS unaudited |
| `c1-faith-a` | `crypt`, `graveyard`, `ruined_castle` (ruined_castle 29 722/396 tris, 8 colliders) | 676/676, 36/36 | inside 38 | builder-reported PASS unaudited |
| `f2-world-b` | Wave 2 seven objects: `rock_arch`, `giant_roots`, `crystal_field`, `campsite`, `beast_nest`, `bone_pile`, `dwarf_workbench` | 707/707 (275 W2 checks), 36/36 | 14 renders | builder-reported PASS unaudited |
| `f3-sky` | 9 sky props (`rift_moon`, `moon_eclipse`, `sky_rift_tear`, 3 clouds, `sky_floating_isle`, `sky_aurora_arc`, `sky_constellation_shards`) | 720/720, 18/18, 20/20 | 20 | builder-reported PASS unaudited |
| `f3-water` | 10 water props (6 core + 4 extras) | 524/524, 20/20, 31/31 | 31 | **WIP** — re-check after worker |
| `b1-work-a` | `refinery` (deferred Wave 1, built after forge/mine polish) | 278/278, 24/24 | 8 | built + inspected by builder; MINOR notes M2; lead audit pending |

---

## 8. Systemic patterns (root causes behind the rows)

1. **Destroyed "tray / sail" motif (FATAL class).** Repeated across a1 round-2 (fixed in round 3), **a2 tavern/elder_hall/storehouse**, **c2 watchtower/gate_house**, **gate house_01**, plus earlier c1 cream sails (fixed). Typical ingredients: flat triangular roof remnants standing upright ("sails"), open/tray wall boxes ("trays"), unsupported slabs/beams, unreduced vertical door/post remnants, bright unsooted rubble, plain tan/mint roof panels. Fix pattern is known from a1 round-3 / b1 lead review: **grounded collapsed roof planes leaning 20–45° on stubs/rubble with tile-side-up weathered palette + charred undersides and broken rafters; graded sooty rubble (charcoal → grey → chips); solid ragged wall stubs; nothing vertical-and-flat; nothing floating**.
2. **LOD1 fidelity / LOD1-only defects.** `a2 elder_hall` upright sail planes + floating beam, `a2 storehouse` full-height billboard board, `c2 watchtower` open dark tray + hovering posts, c1 destroyed LOD1 flat beige/blue, cart destroyed LOD1 box, a1 LOD1 palette drift (gltfpack vertex-colour averaging). LOD1 must be authored as a *smaller valid ruin*, not a leftover primitive or stretched plane; check LOD1 renders for every destroyed state.
3. **Blank rear walls / back panels.** b1 forge/refinery back panels, b2 workshop, f1 outpost supply depot rear wall (broken/rebuilt), f1 outpost plain panels. Front-facing rendered quads hide the problem; add a rear/side render or inspect iso/strip views.
4. **Over-damaged / under-damaged state reads.** `gate_house_intact/damaged` portcullis/arch too weak (intact should read fortified, damaged should show the breach causally); `c2 wall_corner_damaged` clean holes; `c1` damaged thin close-up; `f1 ruined_church` LOD1; `f2 bridge_stone_arch` uniform stone; `waypoint` plain shaft. State continuity (damaged breach ↔ destroyed collapse) must be legible in silhouette, not just coordinates.
5. **Character cuts / attachments.** Floating pauldron shards on 3 dwarves (skin-weight/attachment problem visible across clips), dismembered caps/threads on all 12 creature stages, bull coat/eyes, material identity/palette drift on miner/smith. Numeric probes (`probe_shards.mjs`, `probe_pose.mjs`) catch attachments but only if run across *every* clip extreme and paired with visual inspection.
6. **Palette / brightness under the studio key.** Cloud/sky crowns clipping, limestone/stone reading pale, "butter" barricade, white paving, matron bodice/neck rings, pleated-card roofs. Needs saturate-mid palettes tuned for the 2.2-energy key and soot/charcoal grading on destroyed material.
7. **Validator ≠ visual gate.** Every pair is PASS on validators and verify-glb (incl. `gate` 190/190 for a FATAL destroyed house and `e1` 522/522 for dwarves with floaters). Visual review rounds must stay mandatory for every state and LOD, and W2 assets still owe a visual audit round.

---

## 9. Prioritized fix order

| Priority | What | Rows | Rationale |
| :---: | :--- | :--- | :--- |
| **P0 — finish active takeovers** | `gate house_01_destroyed` (takeover worker); `e1 dwarf_miner/guard/smith` floaters + miner identity/guard face/smith palette (DeepSeek takeover) | F1, F8, N20 | Workers already editing; commit + push per asset, re-validate 190/190 / 522/522, re-render destroyed house / all 6 dwarf looks + strips |
| **P0 — destroyed-state FATAL sweep** | `a2 tavern`, `a2 elder_hall`, `a2 storehouse` (shared destroyed recipe + LOD1); `c2 watchtower_destroyed` (+LOD1); `c2 gate_house_destroyed`; `f2 lair_easy` | F2–F7 | Placeholder reads on core Wave 1 buildings/lairs; shared helper fixes cover multiple assets (a2 `lib_civic_parts.mjs`, c2 `lib_def.mjs`) |
| **P1 — structural NEEDS DETAIL** | `gate` 12 dismembered caps/threads + bull coat/eyes; `c1` destroyed/LOD1 flat beige/blue + church pleated-card roof; `c2` gate_house intact/damaged arch/portcullis, wall_corner_destroyed, barricade_cart damaged + destroyed LOD1; `b2` market_stalls/granary/workshop; `f2` waypoint + bridge_stone_arch | N6–N12, N16–N19 | Visible at game camera on hero/landmark assets; cheap per-asset shape/material steps |
| **P1 — a1 / a2 / f1 residual NEEDS DETAIL** | a1 6 houses destroyed/damaged polish; `a2 healer_hut_destroyed`; `f1 ruined_church_lod1`, supply depot rear wall, `dwarf_shrine_ruined_stone` state/name | N1–N5, N13–N15 | Completes the Wave 1 building pass to peak bar |
| **P2 — MINOR polish** | b1 forge/refinery backs + destroyed roof colour + LOD1; a1 LOD1 palette drift; c1 damaged closeness/card fans; c2 wall_corner damaged holes; f1 prop_barricade/outpost panels; f2 lm_ash_rift shaft, well paving, crystal saturation, dwarf matron/elder/farmer | M1–M14 | Polish only; bundle into the P0/P1 rebuilds to avoid extra rebuild cycles |
| **P3 — audit the unaudited** | Wave 2: a1 stable/bathhouse/library; b2 windmill/sawmill/mine_cart; c1 crypt/graveyard/ruined_castle; f2 7 objects; f3-sky 9; f3-water 10 (after worker commits); b1 refinery check | §7 | Builder-reported PASS only; run the same 5-reviewer + lead crop pass before wiring/merge |
| **P4 — integration** | Wire merged assets into catalog/warmup/transition pass (incl. `structure_*` SFX wiring, sky camera anchors, water `WATER_Y = -2.0` placement) | doc 05 §1.9, §2.7, §3.6 | After P0/P1 rebuilds land so integration uses fixed GLBs, not replaced ones |

---

## 10. Numeric QA status (validators / verify-glb / renders, snapshot 2026-12-28 ~20:57 WIB)

| Pair / worktree | Pair validator | verify-glb `--profile vcol` | verify-png / renders | Assets | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **gate** (`gate/house-wolf`) | `validate_gate.mjs` **190/190 PASS** (`6021b39`); **d-creatures 748/748 PASS** (`summary {total: 748, passed: 748, failed: 0}`, 748 checks) | gate **12/12**; creatures **48/48** | gate 25 PNGs; creatures 144 PNGs (12 quad + 12 lod1 + 12 dismembered + 108 clip strips) | house_01, wolf_mutated, 12 creature stages | `house_01` tris: uc 9 753/3 313, intact 13 851/6 460, damaged 14 933/8 092, destroyed 12 508/2 999; wolf 5 048/2 148 (51 joints, 9 clips). 190/190 PASS **does not** clear F1 FATAL |
| **e1-dwarves** | **522/522 PASS** (`checks_total 522, checks_failed 0, pass true`; generated 2026-12-28T13:47:53.736Z) | **18/18** | 84 PNGs (6 quad + 6 LOD2 quad + 72 clip strips) | 6 looks (miner, guard, smith, elder, matron, farmer) | Working tree has 10 modified files (takeover); round-2 PNGs regenerated |
| **a1-homes** | **864/864 PASS** (`summary {total_checks: 864, failed: 0, houses: 9, wave1: 6, wave2: 3}`) | **72/72** | 83 PNGs (48 LOD0/LOD1 quads for 6 houses + 6 continuity strips + W2) | 9 houses | gate 190/190 |
| **a2-civic** | **568/568 PASS** (4 assets × 142 checks) | **32/32** | 36 PNGs (32 state/LOD1 quads + 4 continuity strips) | 4 (elder_hall, tavern, healer_hut, storehouse) | refinery not built |
| **b1-work-a** | **278/278 PASS** | **24/24** | 26 PNGs | 3 (forge, aether_mine, refinery) | forge 14 884/14 947/13 261 LOD0; mine 8 338/7 564/11 191; refinery 14 104/14 904/14 116 |
| **b2-work-b** | **788/788 PASS** (`totals {assets: 6, passed: 788, failed: 0}`: 445 Wave 1 + 146 windmill + 149 sawmill + 48 mine_cart) | **42/42** | 44 PNGs (18 new W2 quads + 2 strips + Wave 1) | 6 | verify-png 20/20 on new W2 set per PICKUP |
| **c1-faith-a** | **676/676 PASS** (440 church/chapel/bell + Wave 2 checks) | **36/36** | 38 PNGs | 6 (church, chapel, bell_tower, crypt, graveyard, ruined_castle) | church 19 077–29 332 LOD0 / 1 576–2 672 LOD1; ruined_castle 29 722/396 |
| **c2-defence** | **769/769 PASS** (484 + barricades 285) | **64/64** | 64 PNGs (40 Wave 1 + 24 barricades) | 8 | watchtower 10 888–17 956 LOD0; barricades budgets 3 000/2 500/5 000 |
| **f1-world-a** | **259/259 PASS** (exit 0, failed 0) | **26/26** | 16 PNGs | 10 assets incl. village_dwarf layout | ruined_church 29 933/4 483; village 146 114/150 000 tris, 60 colliders |
| **f2-world-b** | **707/707 PASS** (432 Wave 1 + 275 Wave 2) | **36/36** | 35 PNGs | 18 + icons/portraits | lair_hard 29 254/3 840; lair_deadly 20 597/2 860; lair_easy 7 210/672 |
| **f3-sky** | **720/720 PASS** (9 assets; 82 per glow asset, 77 per pure-vcol asset + 2 global) | **18/18** | 20 PNGs, verify-png **20/20 VALID** | 9 | 18 `.glb.import` sidecars; tree clean, pushed |
| **f3-water** | **524/524 PASS** (per asset 51–57, 0 failed, `renders.count 31`, `missing_required []`) | **20/20** (run during this audit) | 31 PNGs, verify-png **31/31 VALID** (run during this audit) | 10 | **WIP at snapshot** (0 commits, 3 untracked dirs); worker then committed 11 commits + pushed, HEAD `3f4bd8c`, tree clean; still visually unaudited |
| **transition-audio** | **SFX QC PASS 11/11** (`--verify-only` re-run 11/11; zero clipped/DC) | n/a | 11 waveform previews (1200×240) | 11 WAVs | tracked via `.gitignore` exception; not wired |
| `main` / `asset-bible` | not re-run (read-only audit); `asset-bible` docs output only | — | — | — | branches above not merged to `main` (`b152340`) at snapshot |

---

## 11. Uncertainties & notes on this register

- **Findings are the lead's verified audit verdicts**; evidence is expressed as defect descriptions plus the crop archive paths. Individual reviewer prose was not re-read for this register — where the brief gave a shorthand (e.g. "creatures 12 standing quads+LOD1+48 clip strips for stag/fox/husky"), the register reports the **on-disk counts** (`12 standing + 12 LOD1 + 12 dismembered + 108 clip strips = 144 PNGs` for 4 species × 3 stages × 9 clips) and notes the brief's "48" as shorthand/unverified.
- **`a1-homes` verify-glb is 72/72 now** (9 houses incl. Wave 2), not the 48/48 quoted in older PICKUPs (6 houses). Likewise `a1`/`b2`/`c1` validator totals include Wave 2 checks (864, 788, 676) — the Wave 1-only baselines quoted in earlier notes were 576/576, 445/445, 440/440.
- **`gate house_01_destroyed`** is being edited in the working tree (`build_house_01.mjs` + two `house_01.json` mirrors modified, uncommitted); the `gate/validation_report.json` 190/190 is the committed `6021b39` state, which predates the takeover edits. Re-run `validate_gate.mjs` + `verify-glb` + re-render after the worker commits.
- **`e1-dwarves`** working tree contains 10 modified files (2 probe scripts + 8 round-2 PNGs for elder/miner/guard/smith); the takeover worker was mid-flight at snapshot. The dwarf review verdicts (F8/N20/M11–M13) refer to round-2 renders.
- **MINOR rows merged from summaries** (M14) are aggregated; per-asset weak lists live in each pair's `QWEN_NOTES.md` / `log.md` (not re-read in full here).
- **`f3-sky` / `f3-water`** were produced after the visual audit round and have **not** had a lead/reviewer visual pass; their "PASS" status in §7 is builder/validator-reported only. `f3-water` was uncommitted WIP during the audit snapshot (20:56 WIB) and was committed + pushed (`3f4bd8c`, 11 commits) at 20:58–21:01 WIB; its validator/verify counts were confirmed on the same on-disk files, but the commit series and docs arrived after the snapshot (see doc 05 §2.6).
- **`refinery`** (`b1-work-a`, 278/278) was built after the forge/mine lead review; its renders were builder-inspected, no lead/reviewer audit row exists beyond the MINOR notes carried in its PICKUP/README.
- **Renders are PNG-valid only:** `verify-png` confirms format/size/chunks (1280×800 RGB8), not visual quality — that is the whole point of this register.
