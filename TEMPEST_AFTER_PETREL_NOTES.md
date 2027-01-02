# Tempest — follow-up notes after Petrel Part A (Josef, 2027-01-02)

Do this after Petrel Part A is done (separate small pass):
1. **Tempest can fly without his axe — slower.** Reverse the earlier axe-less jump rule: double-tap Space while axe embedded/away enters flight again, but at a reduced speed (e.g. 0.6–0.7× cruise/boost or no boost while unarmed); tune in `grit.json` (`tempest_unarmed_flight_*`). Keep axe-less LMB storm fist; recall still LMB/RMB.
2. **Melee hits too weak vs bosses** — raise LMB combo boss damage (or boss damage scaling) so Tempest feels like a heavy bruiser against titans.
3. **Drop frequent boss knockbacks** — bosses should not be knocked/staggered on every hit; replace with **one large ragdoll knockback** trigger (e.g. finisher/charged hit/first break at threshold or once per phase/cooldown), not repeated boss stagger.
4. Verify in `npm run dev`/sandbox, update tests/reel; keep fair-op balance guardrails.
