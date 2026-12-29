# Music slots

Put a file here named after a slot (`.ogg` best, `.mp3` or `.wav` work) and the game plays it there, looped and cross-faded.
Without a file the synthesized stems play. Only add music whose licence allows redistribution: this repository is public.

| Slot | When | Falls back to |
| :-- | :-- | :-- |
| `menu` | lobby and title | `explore` |
| `explore` | day, no danger | stems |
| `night` | night, no danger | `explore` |
| `raid` | a raid is announced or running | stems |
| `boss_<id>` | that boss is awake: `boss_hive_lord`, `boss_rift_archon`, `boss_siege_chieftain`, `boss_imp_swarm_captain`, `boss_aegis_titan`, `boss_dino_tyrant`, `boss_mech_overlord`, `boss_ashen_colossus` | `boss`, `raid` |
| `finale` | the Colossus, or the last stand | `boss`, `raid` |
| `victory`, `loss` | the end of the run | stems |
