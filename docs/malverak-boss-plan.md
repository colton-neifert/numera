# King Malverak boss fight — plan (Run 368, no code)

Payton (2026-11-30): first release must include a real boss fight with King Malverak at a castle; happy ending, no cliffhanger.
NOTE: this is a schedule change; needs Colton's own approval before build (shared-device yes does not count).

## Reuse
- Fight rules: temple-warden `FoeBody` in WorldCanvas (as Onyx, `onyxBoss.tsx`, `templeBoss.tsx`). Malverak = new body/name/tip file `malverakBoss.tsx`, same poses contract (`FangPose`/`FighterAct`: tell, swipe, guard, sit/lean = vulnerable, hurt).
- Location: pick one (open question 3 in story-firstspark.md): (a) the Field castle (`castleField*`, `castleYard`) darkened with Drain Spires, cheapest; (b) darkened Ringhold; (c) new Shadowlands keep (most work). Recommend (a).

## Fight design (once-good, now greedy king; medium Spark)
1. Approach: 3-4 Drain Spires around the yard; shut each with Spark Energy Pull/Burst (puzzle step, teaches the weak point).
2. Phase 1: armoured king, sword sweeps + shockwave tells; hit him when he overswings.
3. Phase 2: he drains the spires' energy for a shield; use Bind/Shield to break it, then hit.
4. Finish: his crown cracks, he kneels, the seal holds, light returns (ending book already planned in story-firstspark.md; no new evil waking).
- Bloodless, friendly-rated like Onyx; a short "he was once good" line at the end.

## Order of work
1. Colton approval + castle choice. 2. Malverak model + poses. 3. Spire props + yard dressing. 4. FoeBody registration + tips + save flag. 5. Ending book rewrite. 6. Tests, real-key fight proof, shots.
Estimate: ~4-6 work blocks.
