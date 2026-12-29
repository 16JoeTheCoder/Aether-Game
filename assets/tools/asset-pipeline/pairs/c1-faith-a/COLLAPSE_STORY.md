# COLLAPSE_STORY — Pair C faith assets (church, chapel, bell_tower)

Continuity audit and causal collapse narrative for the runtime transition pass (intact → damaged → destroyed swaps masked by debris/dust VFX).

All coordinates are **metres from each asset's pivot** (ground centre of its declared wall rectangle), axes as in the GLBs: `+Y` up, `+Z` = main entrance side (door direction), `+X` = right/east face.

Shared rules verified in the final build:
- Every state of an asset shares the same pivot and wall rectangle (`validate_faith.mjs` footprint + pivot checks PASS for all 12 states).
- Damage epicentres are identical between `damaged` and `destroyed` (same coordinates feed `scorchAt`, breach/roof-hole filters and rubble centres).
- Destroyed states contain **no** filtered kit roof/wall triangles — ruin walls, slate heaps and timber are authored geometry. No sail/slab remnants.
- Fallen spire segments are rolled so the taper drop equals the fall angle: both the wide broken base and narrow end rest on the ground/rubble (min y clamped ≥ 0.02).
- LOD1 of damaged/destroyed carries the same identification cues (dark roof hole / wall breach / ragged stump blocks / fallen spire) so state swaps stay legible at 45–60 m.

---

## 1. Church (pivot = centre of 6.0 × 10.0 m nave wall rectangle; tower 3.5 × 3.5 m centred on +Z facade at z = +4.95, front face z = +6.70)

Key heights: floor 0.42, wall top 3.54, ridge 8.43, tower shaft top 12.20, belfry 12.20–14.95, spire apex 21.34, cross top 22.56.

### Continuity of build-up (under_construction → intact)
| Element | under_construction | intact |
| :--- | :--- | :--- |
| Tower shaft | courses 0.42 → 7.90 (17 courses, 0.44), scaffold lifts 1.75/3.35/4.95/6.35, hoist jib 8.35–8.62, slung stone block y 6.60, string courses y 4.62 & 7.82 | shaft to 12.20, string courses 4.62 / 8.05 / 12.14, belfry 12.20–14.95, slate spire, cross |
| Nave walls | back 3 bays (z = −5) + 2 rear bays each side (z = −4, −2) built; open bays timber stud frame | all 15 kit bays + plinths, lancets, buttresses |
| Roof | ridge pole, 10 rafter pairs, purlins/battens, tiled patch back-left quadrant (z < −2.55, x < +0.25) | full `Roof_RoundTiles_6x10`, ridge caps, bargeboards, moss |
| Site | scaffolds front (z 6.70 + 0.72) & left, ladder, timber stack (−4.35, −1.3), stone/brick pile + tub (4.05, 1.2), trestle (2.55, 6.1) | clutter: potted plants (−1.7, 7.15)/(1.72, 7.2), way-cross (−4.75, 4.3), barrels (3.72, −4.1) |

### Damaged (single raid: fire in right nave bay + ram on left wall + belfry strike)
| Epicentre (x, y, z) | Extent / causal detail |
| :--- | :--- |
| Roof fire hole **(1.70, 5.84, −1.70)** | removes roof tiles within ~1.35 (x) × 1.15 (y) × 1.75 (z) noisy ellipsoid → hole on right slope over bay z ≈ −2.6 … −0.8; 7 charred rafter stubs + ridge-beam splinters; roof gable back-right also missing; attic shade + charred cross-beams under hole; ridge cap segment omitted above z = −1.7 |
| Left wall breach **(−3.05, 1.72, 0.00)** | left wall bay z ∈ [−1, +1] clipped to a ragged low stub ≤ ~1.0 m; 3 charred studs; plaster chunk; leaning beam inside from (−2.6, 0.6, 0.35) to (−0.9, 1.8, −0.4) |
| Tower strike **(+1.95, 9.40, +4.55)** | ragged hole in right (+X) face around y 8.35–10.55, z 3.9–5.3; right string course at y = 8.05 omitted; scorch rising 7.0 → 10.5 m; soot on right buttresses |
| Secondary | doors ajar −46°; lancets: left bay i=2 62 % missing, i=3 30 %, right bay i=1 25 %; tower right lancet 75 % broken, left 50 %, front 30 %; left banner torn short, right banner gone; pew toppled; two merlons + one block on ground (2.75, 0.2, 7.2) / (3.05, 0.14, 6.5) |
| Rubble spills | left breach (−3.75, 0, 0.0) 12 stones; tower right (2.45, 0, 4.55) 10 stones; right eaves under roof hole (3.75, 0, −1.9) 11 stones + 14 slate tiles |

### Destroyed (how the damaged structure fell)
| Collapse event | Result geometry (metres from pivot) |
| :--- | :--- |
| Tower fractures at the strike (right face y ≈ 9.4) and topples | Stump survives to ragged top y 3.5–5.6 (higher on back/left, lowest on right/front); 7 soot-dark splinter blocks on top; hollow core backed by dark mortar shell; skip pattern holes y > 2.6 |
| Spire falls east (+X) | Lower burst section (base 3.44 m square, 2.25 m long, roll −116°, shingle rows 9) lies with base at x 2.15, z 4.13–7.57, y 0.02–3.5 → spans x ≈ 2.15–4.2, top toward +X on the ground; torn base faces the tower; upper tip section (2.4 m long, roll −106°) lies from x 5.15 to ≈ 7.6, z ≈ 5.4–6.9, y 0.02–1.7; both ends grounded; ragged rims + recessed dark caps; rubble bed at (3.6, 5.3) and (5.9, 6.1) |
| Nave roof fails at the fire hole (1.7, −1.7) and collapses inward/back-left | Two overlapping slate heaps: main (−0.45, −2.15), 2.9 × 3.5 m, rise 1.20 m, yaw −20°; secondary (1.60, 0.45), 1.8 × 2.1 m, rise 0.72 m, yaw +36°; charred battens visible at torn edges, loose tiles spilling; 4 fallen/leaning beams + 2 snapped rafters |
| Walls stub out around the same breach epicentres | Back wall z = −5.0, x −3.0 … +3.0, h 0.85–2.15; left wall x = −3.0, z −4.85 … −0.35, h 0.55–1.65; right wall x = +3.0, z +0.55 … +3.1, h 0.40–1.05; front-right bay z = +4.95, x +1.05 … +3.0, h 0.35–0.85; left bay z ≈ 0 fully down (as breached); 4 charred studs standing at breaks |
| Bell + cross fall | Bell lies in front of tower at (−1.15, 0.62, 7.65) tilted 78°; gold cross + orb at (2.65, 0.2, 2.35) / (2.6, 0.24, 2.5); plinth gapped on right + front; floor survives only back-left 2×2 tiles, sooted |
| Rubble field | Interior (0.3, −0.9) 38 stones + 16 tiles; spire bed (3.6, 5.3) & (5.9, 6.1); bell patch (−1.2, 7.6) 10; left wall line (−3.6, −2.6) 14; front spill (0.6, 3.9) 8; all soot-graded with 2 large anchor chunks per pile |

Swap cue: tower top (y 12.2–22.6) collapses to < 6 m; length of debris extends +X to x ≈ 7.6 and +Z to z ≈ 8.4.

---

## 2. Chapel (pivot = centre of 4.0 × 6.0 m nave wall rectangle; door bay is front-left at x = −1, z = +3)

Key heights: floor 0.30, wall top 3.42, ridge 7.14; bell-cote saddle on ridge at z = 2.65 (0.35 m behind the front gable); posts y 6.47 → 8.25; bell crown y 8.22, mouth y 7.47; slate cap 8.67–9.09; cross top 9.73.

### Continuity
- Bell-cote in intact/damaged is the same raised superstructure (posts y 6.47–8.25, px ±0.58) so the bell clears the gable apex (7.14) and reads from the front; damaged leans 3° (posts + bell tilt), no blocks removed.
- under_construction has the same plinth/joists/back wall + left rear bay, full timber wall framing, roof rafters/purlins/battens, tiled patch back-left (z < −1.35, x < 0.20), front scaffold + ladder, timber/brick/stone/tub stacks.

### Damaged (same raid, smaller scale)
| Epicentre (x, y, z) | Extent / causal detail |
| :--- | :--- |
| Roof fire hole **(1.05, 4.45 → roof y 5.53, −1.15)** — stored as (1.05, wallTop+1.75, −1.15) | removes tiles in ~1.0 (x) × 0.85 (y) × 1.3 (z) noisy ellipsoid on right slope over bay z ≈ −1.9 … −0.4; back gable corner clipped; charred rafters 5 stubs; attic shade; ridge caps omitted near z = −1.15 |
| Right wall breach **(+2.05, 1.55, 0.00)** | right wall bay z ∈ [−1, +1] clipped to ragged stub ≤ ~1.1 m; 3 charred studs; plaster chunk; leaning beam from (0.9, 0.45, 0.5) to (2.0, 1.5, −0.5) |
| Secondary | door ajar −44°; 50 % lancets shattered (left bay i=2 → 60 %, i=1 25 %; right bay i=0 45 %); front grid 50 %; bell-cote lean 3°; front banner torn short |
| Rubble | right breach (2.72, 0, 0.0) 10 stones; under roof hole (1.65, 0, −2.4) 8 stones + 9 tiles |

### Destroyed
| Collapse event | Result geometry (metres from pivot) |
| :--- | :--- |
| Roof collapses at the hole toward the centre/left | Main slate heap (−0.25, −0.5), 2.5 × 2.85 m, rise 1.08 m, yaw −20°; secondary (1.15, 1.35), 1.35 × 1.65 m, rise 0.55 m, yaw +34°; 4 fallen beams + 1 leaning charred stud |
| Walls stub out | Back z = −3.0, x −2.0 … +2.0, h 0.60–1.95; left x = −2.0, z −2.9 … −0.5, h 0.45–1.50; right x = +2.0, z −0.2 … +1.8, h 0.35–0.95; front-right z = +3.0, x +0.15 … +2.0, h 0.30–0.70; right bay z ≈ 0 open (breach); 3 charred studs stand in the breaks |
| Bell-cote falls off the ridge forward (+Z) | Bell lies by the front steps at (1.35, 0.50, 3.75), s 0.78, tilt 80°; slate cap slabs at (0.25, 0.12, 4.05) and (2.25, 0.10, 3.20); saddle/post stone blocks at (0.45, 0.20, 3.72) and (−0.50, 0.16, 4.00); gold cross at (−1.75, 0.20, 3.55) |
| Rubble | Mound (0.15, −0.5) 26 stones + 12 tiles; right breach (2.35, 0.35) 11 + 8; bell patch (−0.35, 3.55) 10 + 5; heap foot (1.25, 1.45) 9 + 5; gapped plinth right/front; floor survives only back-left patch, sooted |
| Total destroyed height | 2.11 m (low rubble ruin; swap cue = roof/bell-cote disappear and debris spreads to z ≈ 4.5, x ≈ 3.1) |

---

## 3. Bell tower (pivot = centre of 3.0 × 3.0 m shaft; +Z face has the single door at z = +1.5)

Key heights: floor 0.40, shaft top 11.00, gallery deck y = 10.58 (ring 0.64 m out), belfry 11.00–13.80, spire apex ≈ 19.65, cross top 21.91. Buttresses at four corners to y 6.8; medallion on +Z at y 3.35; lancet slits at y 5.75 (+Z), 6.05 (±X), 5.45 (−Z).

### Continuity
- under_construction: shaft courses 0.40 → 6.90, scaffold lifts 1.65/3.20/4.75/6.10 front & right, hoist jib from (−1.2, 7.35, −0.5) to (1.35, 7.95, 1.05), rope hangs from iron pulley (1.28, 7.88, 1.02) to slung stone block y 6.05 (no pole above the jib); dark cap inside open shaft top.
- intact: shaft to 11.0, string courses 4.15 / 8.30 / 10.92, weather streaks below 4.15 & 8.30; 3-row plank gallery ring with corner posts/balusters/joists; pointed-arch belfry with pale voussoirs + headstock + bronze bell (s 1.38); slate spire rows 11; cross.

### Damaged (breach + gallery break)
| Epicentre (x, y, z) | Extent / causal detail |
| :--- | :--- |
| Right wall breach **(+1.80, 6.00, +0.10)** | ellipse y 4.6–7.4, z −0.7 … +0.9 on +X face; skipped blocks across courses; right string course at y 4.15 skipped; soot gradient 3.6 → 8.0; right buttresses darker |
| Gallery damage | right side: outer deck plank row sagged −16°, top rail broken to 55 % length, no posts/balusters on right; broken plank on ground at (2.5, 0.11, 1.75); fallen block at (2.1, 0.9, −0.9) |
| Secondary | door ajar −42°; right lancet shattered 100 %, left 25 %, front 30 %, back 40 %; banner torn; charred beam poking through the breach from (0.3, 5.4, 0.2) to (2.0, 6.5, 0.5) with splinter; rubble at right base (2.35, 0, 0.35) 13 stones |
| LOD1 cue | dark breach patch + soot panel on +X face |

### Destroyed (shaft snaps low, spire & gallery fall east/front)
| Collapse event | Result geometry (metres from pivot) |
| :--- | :--- |
| Shaft fractures through the breach at y ≈ 4.9 | Stump y 0.40–4.90 with ragged top 2.6–4.35 m; 6 soot splinters on top; hollow dark-mortar core; gapped plinth (right/front) |
| Spire falls to +X (east) | Lower burst section (base 3.0 m square, 2.0 m long, roll −112°) from base (2.0, 0.35) down-slope to x ≈ 3.85, z −1.15 … +1.85, y 0.02–3.0; tip section (2.0 m, roll −107°) from x 4.05 to ≈ 6.0, z ≈ 0.3–1.7; both ends grounded; ragged torn rims + recessed dark caps; collapsed slate sheet heap at (3.35, 0.45), 1.5 × 1.9 m, rise 0.52 m |
| Gallery falls with the top | 4 scattered deck planks on ground at (−2.2, 1.5), (1.0, 2.75), (−1.9, −1.7), (2.4, −1.2); charred yoke/beam at (−2.3, 2.85) → (−0.3, 2.15); 3 fallen diagonal timbers |
| Bell & cross fall | Bell lies at (−1.55, 0.55, 2.30), s 1.18, tilt 78°, with tipped yoke beam; gold cross at (1.95, 0.18, 1.75) + orb (1.9, 0.22, 1.9) |
| Rubble | Stump base (0.2, 0.2) 20 stones + 8 tiles; spire footprint (3.2, 0.5) 18 + 18; bell patch (−1.4, 2.3) 10 + 5; rear (−1.4, −1.5) 8 + 4 |
| Total destroyed height | 5.24 m (was 21.91 m; swap cue = 17 m of spire gone, debris reaches x ≈ 6.1) |

---

## 4. Audit results
- **Renders inspected (all 24):** 12 LOD0 quads + 12 LOD1 quads; PNG structure verified (`verify-png.mjs` all VALID).
- **Continuity PASS** for all three assets: shared pivots/footprints; damaged & destroyed share epicentres (church roof 1.7/−1.7 & left breach z 0 & tower right 9.4; chapel roof 1.05/−1.15 & right breach z 0; bell tower right breach y≈6 & gallery right); no sails; rubble graded with anchor chunks; fallen parts rest on ground.
- **Known visual limits:** spire chunks still read as stepped/corrugated wedges up close; LOD1 roof/gable forms are slabs; slate colours are flat per-face (no texture).

---

## 5. Crypt (Wave 2; pivot = ground centre of 5.2 × 5.6 m wall rectangle; +Z = arched door)

Key heights: floor 0.36, wallTop 3.30, ridge 5.05, eaves y=3.02 at |x|=2.88; roof Z −3.12 … +3.18; stone cross finial top 5.97. Door clear x −0.75..+0.75; jambs x ±0.75..±0.99, spring y=2.18, inner arch apex 2.93, outer apex 3.17. Gate hinges (±0.74, 0.41, 2.68); intact leaves w 0.74 swung inward (left yaw 84°, right yaw 96° → 1.5 m threshold walkable).

### Continuity (under_construction → intact)
| Element | under_construction | intact |
| :--- | :--- | :--- |
| Walls | back 5 courses (to 2.46 m), left 3 (1.62), right 2 (1.20), corner quoin columns, door jamb starter 2 blocks each side; dark backing on built walls | 7 courses (floorY 0.36 → 3.30), 4 blocks/side + bevelled quoins, custom front masonry with arched opening + capstone, dark mortar backing, 8 stone gable blocks/row clipped under roof line, buttresses |
| Door | timber arch centering (2 posts + 7 curved segments + tie) + jamb starters, no arch/gate yet | jamb blocks + 9 sandstone voussoirs + keystone, iron double gate, iron threshold strip |
| Roof | ridge pole, 6 rafter pairs, 2 purlins/slope, battens, front/back trusses, back-left slate patch (rows 0–2, cols 0–3) | 6-row staggered slate courses (9 cols), ridge caps, eave fascia, bargeboards, cross finial |
| Site | front scaffold z = 3.52 (lifts 1.35 / 2.65), right scaffold x = 3.32, ladder, hoist post at (2.95, 2.5) with jib/rope/slung block, timber/brick/stone/tub stacks, loose dressed stones | 2 urns on pedestals (±1.86, 3.24), lantern pedestal (2.62, 3.28), 4 bollards (±1.55, 3.74 / 4.12), steps, 2 interior sarcophagi (±1.65, −0.7) |

### Damaged (single raid: fire in the right roof slope + crack at the front-right wall)
| Epicentre (x, y, z) | Causal detail |
| :--- | :--- |
| Roof fire hole **(+1.15, ≈4.31 roof surface, +0.55)** | skips slate tiles in ragged ellipse rx 1.28 (x) × rz 1.45 (z) on right slope; ridge caps omitted for |z−0.55|<0.75; 4 charred exposed rafters (z −0.55 … 1.4) + 2 snapped stubs + batten; attic shade y 3.14; soot radius 2.5 |
| Right wall crack **(+2.6, 0.9–2.6, +1.35..+2.25)** | 2–3 missing wall blocks in the front-most right bay (k=3 across y 0.9–2.6, k=2 above y 1.55) revealing the dark backing; LOD1 dark patch at (2.6, 1.55, 1.85); soot radius 1.9 centred (2.65, 1.35, 1.75) |
| Emblem plaque | lower-right 2 ring blocks missing + 2 dark crack strokes |
| Gate | left leaf still open; right leaf wrenched ajar (yaw 224°, tilt −8°, bent bars) |
| Secondary | right urn toppled (broken base on pedestal; urn lying at (2.5, 0.33, 3.62)); front-right bollard toppled at (1.75, 4.28); 2 fallen wall blocks (2.42, 0.18, 1.72)/(2.86, 0.14, 1.35); right gable lower blocks clipped |
| Rubble | right-front (2.5, 1.75) 9 stones + 3 tiles; interior under hole (1.25, 0.55) 8 stones + 7 tiles |

### Destroyed (same raid: right-front wall gives way, roof collapses right/forward)
| Collapse event | Result geometry (metres from pivot) |
| :--- | :--- |
| Roof falls at the hole and slides right/front | Grounded `addSlateHeap` main (0.3, 0.2), 3.1 × 3.65 m footprint, yaw −18°, rise 1.20, yLow 0.12; secondary (1.78, 1.48), 2.2 × 2.5 m, yaw 30°, rise 0.84, yLow 0.10; snapped ridge pole + loose tiles reach x ≈ 4.2, z ≈ 2.9 |
| Walls stub out around the crack | Back z=−2.8, x −2.5..2.5, h 0.78–2.2; left x=−2.6, z −2.62..0.55, h 0.58–1.82; front-left z=+2.8, x −2.55..−1.02, h 0.72–2.05; front-right z=+2.8, x 1.02..2.52, h 0.34–0.86; right x=+2.6, z −0.15..1.15, h 0.34–0.96 |
| Broken arch | Left jamb at x≈−0.87 full height to spring 2.18; 4 surviving voussoirs at θ 168°, 147°, 125°, 101° (top ≈3.2 m); right jamb bottom stub (0.88, 0.5) |
| Fallen lintel / arch pieces | Voussoir/keystone blocks at (0.42, 0.2, 3.36), (−0.5, 0.17, 3.72), (1.22, 0.18, 3.1), (0.02, 0.15, 4.06); jamb block (1.68, 0.21, 2.92); stone cross finial lying at (−1.72, 0.16, 3.72) |
| Gate + urns + lantern | Lying gate leaf hinge (1.35, 0.09, 3.42), yaw 26°, tilt −88°; half-leaf at (−1.45, 0.14, 3.62); loose bars (0.5..1.35, 3.75..4.05) & (−0.25..0.05, 3.2..3.86). Broken urn base on left pedestal (−1.86, 3.24) + shards (−1.5, 3.5); right pedestal stone at (1.9, 3.42) + shards (2.35, 3.55); lantern pedestal fallen stub (2.62, 3.28) + lantern on ground (3.24, 0.2, 3.63) |
| Bollards | Left pair stands (−1.55, 3.74)/(−1.55, 4.12); right pair toppled at (1.7, 3.72)/(1.95, 4.38) |
| Charred timbers | 5 beams draped across the heaps; 4 charred stubs standing at breaks (−2.52, 0.62), (−1.0, −2.78), (1.15, 2.76), (2.55, −0.22) |
| Rubble fields | Interior/roof (0.35, 0.35) rx 2.15 rz 2.35: 24 stones + 14 tiles; front spill (0.5, 3.2) 13 + 8; right-front (2.4, 1.35) 10 + 6; back-left (−1.9, −1.9) 7 + 3 — all darken 0.58–0.62 |
| Swap cue | Roof, gable and door arch vanish; surviving height 3.20 m (broken arch column) over ≤1.4 m slate heaps; debris extends x −2.95..4.24, z −3.15..4.94 |

## 6. Graveyard (Wave 2; single `ruined` static prop set — no state transitions)
Pivot ground centre of the walled yard; bounds x −4.99..4.99, z −3.99..3.66 (9.98 × 7.65 m), height 5.17 m (dead tree). Gate posts at (±1.5, 3.16) with lantern on the right post (1.5, 1.66, 3.56) and iron gate leaf ajar on the left post (hinge −1.26, 0.2, 3.16; yaw 122°). Path x −1.2..1.2 clear. 3 box colliders only on the boundary walls (back z=−3.7, left/right x=±4.7, heights 0.84). 14 markers (9 slab headstones round/pointed some leaning/nibbled, 3 stone crosses — one celtic ring, 1 iron cross, 1 obelisk, 1 broken stub with fallen chunk), 4 grave mounds, ledger tomb (−2.3, 1.72), urn pedestal (−4.0, 2.42), dead tree at (4.08, −3.0), 9 grass tufts.


## 7. Ruined castle (Wave 2 optional landmark; single `ruined` state — no transitions)
Pivot = ground centre of the ~20 m curtain-wall courtyard, +Z = gatehouse. Walls at x/z = ±9.4 m (0.9 m thick); bounds x −9.90..+9.89, z −9.90..+11.41 (gatehouse + fallen masonry on +Z), height 12.30 m (charred beams on tower top).
- **Gatehouse (+Z, z 8.3..10.3):** two ragged piers at x = ±2.775 (half 0.925 × 1.0); left pier top 5.7–6.45 m, right 4.7–5.45 m; 11-block double-face stone voussoir arch (inner r 1.5, outer r 1.85, spring y 2.8, apex ≈4.3/4.65, keystone top); jamb pillars x ±1.675 full depth; broken spandrel: rows at y 4.98 (x −1.22, 0, +1.22) and 5.44 (x −0.62, +0.62) — right third missing; dark tunnel ceiling y 4.12 + passage floor strip; fallen blocks at (1.35, 10.75), (2.35, 10.95), (0.65, 11.15), (−1.9, 10.8); charred portcullis beams inside/at foot. Passage clear x −1.5..+1.5.
- **Tower stump (back-left, (−7.2, −7.2), 4.4 m square):** ragged crown 8.1–11.4 m (back/left high, front/right low), dark interior plug y 7.55, arrow slits on +Z face (x −6.95, y 5.3 & 7.4) and +X face (y 6.1, z −7.0), gapped plinth on front/right, charred beams to 12.3 m, leaning rafter at (−5.4..−4.5, 0.3..4.6, −4.4..−5.05).
- **Curtain walls (ragged stepped tops, breaches):** back x −5..9.4 at z −9.4 (breach x≈3.4..5.4 → h≈0.7); left z −5..9.4 at x −9.4 (breach z≈1.8..3.8 → h≈0.6, taller near tower/corner); right z −9.4..9.4 at x 9.4 (low 0.5–2.6 with tall fragment z≈−1.5 to ~3.8 m and collapsed stretch z≈3.2..6.2); front-left x −9.4..−3.7 at z 9.4 (breach x≈−7.4..−5.6); front-right x 3.7..9.4 at z 9.4 (mostly 0.4–2.2, low near x≈7.2).
- **Courtyard:** earth slab 17.2×17.2 (top y 0.04); 9 worn paving slabs along gate path (z 7.6..0.2) + 8 flag patches; rubble fields listed above; two grounded slate heaps at (−2.45, 6.35) & (2.75, −2.6); 6 charred beams across courtyard/ruins; 8 grass tufts, 3 moss cushions.
- **Colliders (8) & clear gate passage:** see `decision.md` §10. Gate passage x −1.5..+1.5 at z 8.3..10.3 is collider-free (piers at |x| ≥ 1.85).
- **LOD1 cues:** tower block + stepped crown, gatehouse piers + dark arch + spandrel, 7 wall slabs, 2 slate heap slabs, 6 rubble boxes, 2 beams; 396 tris.
