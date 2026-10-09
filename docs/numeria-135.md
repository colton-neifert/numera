# Numeria 135 — progress log

Branch `visual-overhaul` (builds on the visual-overhaul passes 4–9; nothing from them is undone).
Fixed rules: commit often, no push, scratch (`screenshots/_*.mjs`, `screenshots/overhaul/*.png`) untracked;
KEEP_COL, spawn, TEST_ALL_GEAR, temple gates, world bounds and dungeon exit destinations untouched;
GrassTerrain segs not raised; iPad perf first. Only tests that were actually run are listed as passed.

This run: PHASE A (bug hunt) + PHASE B (movement feel, camera, horse).

## Completed

- New probe `scripts/qa-float-probe.mjs` (floating/buried props per spot, instanced meshes per instance, moving objects filtered).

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

- A1 Moat bank rocks/flower tufts hover up to ~0.7 m on the north/east banks behind the keep (float probe). Root cause: `BankBits` placed all 28 bits at one shared height, `fieldHeight(0, KEEP_Z)`.
- A2 The valley deer (giant tree valley, ~x 358–370, z 71–77) hovers ~0.45 m: the model had a body, head and ears but no legs (float probe).
- A3 The "curious window" (slash it for a reaction) sat 2.3 m inside Nana's cabin: the pane was invisible and the reaction unreachable (float probe, then house AABB check).
- A4 A non-finite hero position (seen once as `live.x === undefined` during a dev-server dependency re-optimisation mid-boot) makes `camera.lookAt` throw every frame and `setTargetAtTime` reject NaN: ~17k errors, page stuck. Root trigger was a dev-only module reload, but nothing validated warp targets or the per-frame position, so any bad warp would do the same.
- A5 The dev hooks (`__cam`, `__atmo`) were re-assigned with a fresh object literal every frame (per-frame allocation).
- Probe leads checked and judged fine: keep towers/stalls/awnings and stair flights (legit height), spiral carvings on rock faces, flower heads on stems (instanced heads float on purpose), butterflies/birds (moving), sun-shrine blocks inside the shrine footprint (puzzle courtyard).

## Bugs fixed

- A1 `moat.tsx` BankBits: each bit takes `fieldHeight` at its own spot.
- A2 `giantTree.tsx` Deer: four legs with a diagonal-pair walk cycle matched to its drift speed.
- A3 `curious.tsx`: WINDOW moved onto the cabin's south wall face, off the door.
- A4 `WorldCanvas.tsx`: warp/spawn targets must be finite (`finiteXZ`) or are dropped; per-frame guard restores the last good position (and zeroes velocity) if x/y/z go non-finite, warning once; `music.ts setScene` sanitises every amount before it reaches an AudioParam.
- A5 Dev hooks set once in an effect (also exposes `__scene`, `__gl`, `__hero` for probes).

## Tests passed

- (none yet this run)

## Tests not possible

- Real iPad / Safari performance and touch: no device here; headless Chrome + SwiftShader only (software GL, ~3–8 fps, shadows off, grass governor forced off unless pinned).
- Audio can only be checked structurally (node counts, play/stop calls via instrumentation); nothing is listened to.
