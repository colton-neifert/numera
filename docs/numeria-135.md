# Numeria 135 — progress log

Branch `visual-overhaul` (builds on the visual-overhaul passes 4–9; nothing from them is undone).
Fixed rules: commit often, no push, scratch (`screenshots/_*.mjs`, `screenshots/overhaul/*.png`) untracked;
KEEP_COL, spawn, TEST_ALL_GEAR, temple gates, world bounds and dungeon exit destinations untouched;
GrassTerrain segs not raised; iPad perf first. Only tests that were actually run are listed as passed.

This run: PHASE A (bug hunt) + PHASE B (movement feel, camera, horse).

## Completed

- (none yet)

## Remaining

- Phase A: probes (floating/buried meshes, long-session heap/listener/audio-node growth, per-frame allocation scan), audio checks, movement edge cases, horse edge cases.
- Phase B: locomotion blending, foot contact on slopes, turn lean/lead, jump phases, climb/swim/mount blends, per-surface variation, camera collision/framing, horse gaits.
- Later phases (not this run):
  - C Music: original procedural soundtrack (main theme; Oakstead, field, forest, castle, water/fire/dark dungeon, snow, boss), crossfades, no restarts at boundaries, combat transitions, persistent music/SFX/ambient volume sliders. No copyrighted or recognisable melodies.
  - D SFX: footsteps synced to foot contact with variation, hoofbeats synced to gait, positional water/waterfall/fire, per-area ambience, interaction sounds.
  - E Alive world: wind sway, birds, butterflies, fireflies, NPC idles, shopkeeper poses, chimney smoke, banners.
  - F Combat feel: hit feedback, enemy reactions, knockback, defeat, hitbox/visual agreement.
  - G Discovery cues and secret-found reward.
  - H UI polish and iPad touch controls.

## Bugs found

- (none yet)

## Bugs fixed

- (none yet)

## Tests passed

- (none yet this run)

## Tests not possible

- Real iPad / Safari performance and touch: no device here; headless Chrome + SwiftShader only (software GL, ~3–8 fps, shadows off, grass governor forced off unless pinned).
- Audio can only be checked structurally (node counts, play/stop calls via instrumentation); nothing is listened to.
