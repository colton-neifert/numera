# Numeria 135 — progress log

Branch `visual-overhaul` (builds on the visual-overhaul passes 4–9; nothing from them is undone).
Fixed rules: commit often, no push, scratch (`screenshots/_*.mjs`, `screenshots/overhaul/*.png`) untracked;
KEEP_COL, spawn, TEST_ALL_GEAR, temple gates, world bounds and dungeon exit destinations untouched;
GrassTerrain segs not raised; iPad perf first. Only tests that were actually run are listed as passed.

This run: PHASE A (bug hunt) + PHASE B (movement feel, camera, horse) + PHASE C (music).

## Completed

- New probe `scripts/qa-float-probe.mjs` (floating/buried props per spot, instanced meshes per instance, moving objects filtered).
- New probe `scripts/qa-soak.mjs` (long session: heap, GL geometries/textures/programs, scene objects, window/document listeners, Web Audio nodes/sources/contexts per cycle).
- New probe `scripts/qa-motion-probe.mjs` (open walk, idle, wall push, camera sight line over hills, riding sounds and reins).
- Per-frame allocation scan of every `useFrame` body (grep for `new THREE.*` / `.clone()` / unguarded setState): one real hit (A6), the rest are pooled or one-time.
- B1 measured motion: `live.groundSpeed` (distance actually covered, smoothed) and `live.yawRate`; hero gait cadence, walk/idle switch and footsteps follow ground speed, not stick intent.
- B2 turn lean from the real yaw rate x ground speed (was stick X); head leads into turns.
- B3 standing across a slope: pelvis drops to the lower foot, uphill knee bends (heightAt sampled at each foot; bare terrain only).
- B4 jump: launch extension for the first beat before the tuck; falling legs reach for the ground; landing squash unchanged (timed to contact).
- B5 camera: terrain sight-line lift (fast up / slow settle), smoothed look-at height (soft on steps, firm on falls, snaps on teleports), slightly wider framing in open fields at speed.
- B7 attacks never lock or slide: sword swing (all but the overhead jump slash) and charge keep the legs stepping with ground speed while the arms/torso play the action.
- B8 per-surface gait (hero): shallow water and snow lift the knees and slow cadence a touch; stone/boards/dungeon floor have a crisper, smaller bob.
- B9 dismount: eased 0.32 s step down to her left (right if blocked), through collision.
- B6 horse: walk (4-beat) / trot (diagonal pairs) / gallop (rocking) leg phasing blended by speed; hoofbeats 4 or 2 per stride by gait; body pitches to the slope; rider rides the horse's bob and pitch; tail restrained; live reins from the bit rings to the rider's hands (two sagging segments a side), resting reins when not mounted.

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

- qa-soak: `SETTLE=<secs>` idles on the last world and re-samples (separates R3F deferred dispose from leaks); AudioContext lead threshold now >2 (sfx + music are by design).
- B10 camera collision: the hero->camera line is marched (7 samples, xz) through `collideWorld` (the hero's own solids: houses, walls, dungeon walls, props); the camera is pulled in front of the first hit (min 30% distance) and lifted a touch. Pull-in eases fast (k=12/s), release slow (2.2/s): no snap, no pumping. Skipped in house interiors and zip lines (fixed cams).
- B11 pose blends: a per-hero post pass (`blendPose`) watches the locomotion state (ride / zip / swim / climb / ground) and for 0.26 s after a change eases every joint (root, torso, head, arms, forearms, legs, shins; root/torso height) from last frame's on-screen pose, so dismount, water entry/exit and grabbing/leaving a ladder no longer pop.
- `useDisposable` helper (`world3d/useDisposable.ts`): useMemo + dispose on rebuild/unmount (arrays/plain objects of geometries/textures too).

## Phase C — music (9 Oct)

- New score (`src/game/score/score.ts`, pure data + generators; `score/engine.ts`, Web Audio). All original. One main motif,
  `1 . 2 5 — #4 5 | 3 — — 2 3 1` (leap to the fifth, lydian #4 leaning back into it, settling on the third); every theme re-modes,
  re-rhythms or fragments it.
- Instruments: flute (sine + vibrato LFO that fades in + band-passed breath noise), pluck (saw through a closing low-pass), harp (triangle,
  long decay), FM bell (3.5:1) and FM soft piano (1:1), pad/strings (two detuned saws, low-pass), brass (saw, low-pass swell),
  triangle bass, kick/timpani (pitch-drop sine), shaker/snare (filtered noise). Each voice disconnects its nodes on `ended`.
- Themes: title (D major 84, flute/harp/strings), Oakstead (F major 3/4 waltz 108, piano/lute/bass), field (D lydian 112 half-time,
  flute/strings/pluck/shaker), forest (E dorian 76, bell fragments/harp/pad), clearing (A lydian 60, bells + pad; used for the
  secret nook / your room), castle (Bb major 72, brass motif in augmentation, strings, timpani), water temple (A aeolian 84, harp 16ths,
  bell), fire temple (C phrygian 118, 3+3+2 low ostinato, brass enters on loop 2, kick/snare), dark temple (B harmonic minor 54,
  bell shards with long rests, quiet), snow (E lydian 66, high bells, wide pad), boss (D harmonic minor 136, bass + drums, brass
  motif joins loop 2, strings loop 3), combat (A minor 144, 2-bar loop).
- Mapping `themeForBed(bed, world)`: town/shop/cook -> Oakstead; field/night/ride -> field (so dusk, mounting and stalls never
  restart anything); dungeon -> water (lake/marsh/fen), fire (crater/waste), snow (ridge/spire), forest (grove/hollow), else dark.
- Player: lookahead scheduler (90 ms tick, 0.3 s horizon), loops per theme, skips ahead after a suspended tab instead of bursting.
  Equal-power crossfades (`xfade`/`curve`): 0.8 s into combat/boss, 3 s out of a fight, 2.6 s between areas; at most two tracks
  (an older fading track is cut before a new fade). Dwell/hysteresis from A13 kept; same-theme beds switch silently.
- Dialogue/ocarina duck the score to 32% (fanfares still 12%).
- Mixer: new ambient bus (water/waterfall loops, birds/wind/fire crackle, cave drips) beside music/SFX/voices; Backpack > Sound
  has Music / Sounds / Voices / Ambient sliders, persisted in the save store (`vol`, applied on rehydrate).
- C1 (bug) the overworld music interval was created once and read `worldId`/`combat` from its first render: after any world change
  the bed fell back to "field" (castle and temples played the field music after the dwell). It now reads both from the store each tick.

## Phase D — sound effects (9 Oct)

- Pure timing (`src/game/sfxSched.ts`): `footContacts` = heel strikes from the hero's leg-swing phase (`live.footPhase`, legs = sin,
  strike at π/2 + kπ), none below 0.7 m/s ground speed; `hoofHits` per gait pattern (walk 4-beat, trot 2-beat diagonal pairs, gallop
  3-beat + suspension) over `horsePhase`, none standing / backwards / after NaN, never more than a stride per frame; `stepVoice`
  per surface (grass, dirt, stone, wood, snow, shallow water, dungeon floor) with random filter/length/level spread; `landIntensity`.
- Voices (`src/game/sfxVoices.ts`): pooled noise (3 shared buffers per context, random offset), every voice disconnects on `ended`:
  footstep (body + grit + heel thump, snow crunch grains, water splash), landing (scaled by fall speed), hoof (soft/hard/snow/water),
  sword whoosh (swept band-pass), shield clang (3 inharmonic partials + hiss), bow draw creak, arrow release, menu move/select.
- Wiring: footsteps fire on the animation's heel strikes (WorldCanvas) and need 0.2 s of real motion; snow near SNOW_AT, dungeon floor
  in temples; grass rustle on some running steps; landings pass the fall speed; horse hooves use the gait pattern and surface (water
  splashes); mount neigh / hard-stop snort unchanged; bow draw on pull start, arrow on release; dialogue choices tick (menuMove).
- `audio.ts noise()`: decaying-noise buffers pooled per 10 ms bucket (was a new AudioBuffer per sound); tone()/noise() disconnect on end.
- Ambient bus layers (music.ts `ensureAmbLayers`, built once, gains only): wind (gust LFO; stronger in snow; outdoors), insects at night,
  village murmur near Oakstead, fire bed near a warm fire, temple drone per type (water/fire/dark). Waterfall/pond loops and the birds,
  wind puffs, crackles and cave drips of `startAmbience` moved from the SFX bus to the ambient bus.
- Interactions: pressure plate (grind + thunk before the sting), switch/lever (click-clack), gate (chain rattle). Chest, door, treasure,
  enemy hit/defeat already existed and were kept.
- D1 (bug) new GainNodes default to gain 1 until their first automation event, so the first samples of noise bursts went through
  unattenuated: high-pass/band-pass bursts spiked to -2 dBFS (clicks) in the first renders. All voices (sfx and score) now start at 0.
- D2 (bug) a short ground-speed blip while pushing into a wall ticked footsteps once heel strikes drove them (motion probe 6/7):
  footsteps now need 0.2 s of continuous motion.

## Bugs found

- A1 Moat bank rocks/flower tufts hover up to ~0.7 m on the north/east banks behind the keep (float probe). Root cause: `BankBits` placed all 28 bits at one shared height, `fieldHeight(0, KEEP_Z)`.
- A2 The valley deer (giant tree valley, ~x 358–370, z 71–77) hovers ~0.45 m: the model had a body, head and ears but no legs (float probe).
- A3 The "curious window" (slash it for a reaction) sat 2.3 m inside Nana's cabin: the pane was invisible and the reaction unreachable (float probe, then house AABB check).
- A4 A non-finite hero position (seen once as `live.x === undefined` during a dev-server dependency re-optimisation mid-boot) makes `camera.lookAt` throw every frame and `setTargetAtTime` reject NaN: ~17k errors, page stuck. Root trigger was a dev-only module reload, but nothing validated warp targets or the per-frame position, so any bad warp would do the same.
- A5 The dev hooks (`__cam`, `__atmo`) were re-assigned with a fresh object literal every frame (per-frame allocation).
- A6 `HeroSling` allocated a `new THREE.Vector3` per band per frame (per-frame allocation scan).
- A7 Footsteps played while mounted (boot steps layered under hoofbeats): the footstep gate never checked `live.mounted`.
- A8 Pushing into a wall kept the run cycle and footsteps going on the spot: gait and steps read `live.speed` (stick intent, stays 16.5 against a wall), never the distance actually covered.
- A9 Turn lean read the stick's X axis; with camera-relative movement that is "move right", so running straight across the screen leaned sideways.
- A10 Soak lead "+3k GL geometries per cycle": traced to R3F's idle-priority deferred dispose under headless load; after 30 s idle the count drops back to baseline (3948 vs 3150 at boot), so not a leak. Residual: ~70 `useMemo` geometries (PathRibbon, house extrudes) not disposed on unmount (see Remaining).
- A11 Pressing E at the horse while a villager (Ash) wandered within talk range opened the conversation instead of mounting: talk always outranked the horse in the interact chain (found by qa-motion-probe).
- A12 Storey-roof gables built a new `ExtrudeGeometry` in the render body on every re-render and never disposed the old one (soak geometry trace, `house.tsx StoryRoof`).
- A13 Music restarted at boundaries: the scene bed is re-evaluated every interval tick, so walking the village edge / snow line / past a stall flipped town<->field and each flip faded out and restarted the phrase; dusk and the cook fire had no hysteresis either.
- A14 Attacking or charging while moving kept a static leg stance, so the hero slid along with planted feet.
- A15 Every dismount (key, "too steep", at a door/cave mouth) left the hero standing inside the horse at her centre.
- A16 A NaN ground height would make the landing test never pass: the hero falls forever with a finite y that the position guard can't see. Ground now falls back to terrain / last good y.
- A17 The lunch-bell nook post (village, 2,-100) hung 0.4 m above the ground: a 1.4 m post centred at 1.1 m (float probe lead, `nooks.tsx`).
- A18 The village "bird" moment (-16,-116) was a lone flat plank hovering 2.2 m up with nothing under it (float probe lead, `moments.tsx`).
- A19 Giant-tree mouth vine floated 2.9–6.1 m up, attached to nothing (float probe lead, `giantTree.tsx`). Fixed: hangs from the trunk underside (3–9 m).
- A20 A warp (door, world change, test warp) in the first 0.32 s after a dismount was undone: the B9 step kept lerping the hero back toward the horse (regression sweep `bridge-day` ended at the paddock, 16.75,-62.2). Root cause: the step only cancelled on `warpTo`/`roomWarp`, which the warp itself had already consumed that frame.
- Probe leads checked and judged fine: the grey cap on the pale pillar at (55,360) (stacked, touching); keep towers/stalls/awnings and stair flights (legit height), spiral carvings on rock faces, flower heads on stems (instanced heads float on purpose), butterflies/birds (moving), sun-shrine blocks inside the shrine footprint (puzzle courtyard).

- A21 GPU geometries/textures built in `useMemo` and handed over as `geometry={geo}` / `map={tex}` were never freed on unmount: R3F only disposes what it created declaratively (and `Material.dispose()` does not free its maps), so every world/dungeon remount left buffers behind (32 geometry sites + PathRibbon, 2 townLife canvas-texture sites). Isolated soak (:8095 worktree, 4 cycles) before the fix: geometries still draining at 4581 after 120 s idle (R3F idle-priority dispose); after: drained to and held at 4559 from 60 s to 180 s idle (boot 3133). Most of the in-cycle "growth" was deferred disposal (A10), not a leak.

## Bugs fixed

- A1 `moat.tsx` BankBits: each bit takes `fieldHeight` at its own spot.
- A2 `giantTree.tsx` Deer: four legs with a diagonal-pair walk cycle matched to its drift speed.
- A3 `curious.tsx`: WINDOW moved onto the cabin's south wall face, off the door.
- A4 `WorldCanvas.tsx`: warp/spawn targets must be finite (`finiteXZ`) or are dropped; per-frame guard restores the last good position (and zeroes velocity) if x/y/z go non-finite, warning once; `music.ts setScene` sanitises every amount before it reaches an AudioParam.
- A5 Dev hooks set once in an effect (also exposes `__scene`, `__gl`, `__hero` for probes).
- A6 `heroes.tsx` HeroSling reuses one scratch vector.
- A7/A8 `WorldCanvas.tsx` footsteps need `!live.mounted` and measured ground speed; `actors.tsx` hero gait uses `heroMove()` = min(stick speed, ground speed).
- A9 lean from `live.yawRate` (B2).
- A11 `WorldCanvas.tsx` interact chain: at the horse with a villager in range, the nearer of the two wins.
- A12 `house.tsx`: gables come from a per-size cache (`gableGeo`).
- A14 `actors.tsx` `walkLegs()` layer in the swing and charge branches. A15 `WorldCanvas.tsx` dismount step (B9). A16 finite floor fallback.
- A17 post centred at 0.66 (planted), bell head at 1.5. A18 a sparrow (body, head, beak, tail, wings that flap when it takes off) on a 1.15 m fence post; same fly-off trigger.
- A20 the dismount step remembers where it last put the hero and stands down if anything else moved her (>1 m) since.
- A13 `music.ts setScene`: a new bed must be asked for steadily for 1.6 s (2.6 s when leaving a fight) before the music changes; battle/boss and world changes (`now: true`) switch at once; hysteresis on the night (0.55/0.45) and cook (0.72/0.6) thresholds. New unit test `scripts/music-dwell.test.mjs` (fails on the old code, passes now).
- A21 `useDisposable` at every useMemo geometry/texture site.

## Tests passed

- tsc --noEmit: clean (after B1–B6 WIP).
- npm test: 249/252; the 3 failures are `scripts/grok-pwa-plugin.test.mjs` OG-card tests, failing identically on a clean checkout of a3b2caf (pre-existing, platform plugin, not game code).
- qa-paddock-bridge: RESULT ok. qa-save-roundtrip: RESULT ok (11/11). cam-test: ran, exit 0 (shots only). walk-test: ran, exit 0.
- qa-soak (6 cycles, isolated worktree server on :8081): listeners flat (173), 2 AudioContexts constant (sfx + music, by design), playing sources flat (~72), scene objects flat; GL geometry growth explained in A10.
- qa-motion-probe: 6/6 pass after A11 (open walk, idle, wall push drift 0 / 0 steps, camera sight line min clearance 1.31 m over 30 samples, riding 0 boot steps + hoofbeats, live reins visible and ending at the left hand).
- qa-motion-probe after A15: 7/7 (adds "dismount steps clear of the horse": 0.99 m from her, not in a house).
- music-dwell.test: pass (and confirmed failing against the pre-fix music.ts).

- qa-soak SETTLE=30, 2 cycles (shared :8080 dev server, 9 Oct): listeners flat 173, 2 AudioContexts, 0 page errors; OPEN LEADS: geometries 3134 -> 11079 after 30 s settle (still well above the 3948 seen in the earlier 6-cycle run; needs a longer settle to separate from A10), audioNodes 696 -> 3263 is the cumulative creation counter (`A.nodes++` per create), not live nodes, so not a leak by itself.
- 9 Oct re-run: tsc clean; npm test 250/253 (same 3 OG-card failures); qa-paddock-bridge ok; qa-save-roundtrip ok; cam-test exit 0; walk-test exit 0; qa-motion-probe 7/7. Regression sweep (`screenshots/_sweep.mjs`) did NOT complete: page.screenshot timeouts under load (~20 shots taken before the crash).
- 9 Oct (b08c3ca): tsc clean; npm test 250/253 (same 3 OG-card failures).
- qa-soak SETTLE=180, 4 cycles, isolated worktree server :8095 at b08c3ca: geometries 3133 boot -> 4592 by settle+30s and flat to settle+150s; textures 15 -> 24 (was 15 -> 44 before the townLife fix, i.e. a real per-remount texture leak, now gone); listeners 173 -> 174; 2 AudioContexts; 0 page errors. The remaining +1.46k geometries are flat (cached first-visit assets), not growth.
- Regression sweep (`screenshots/_sweep.mjs`, run alone on :8095, 300 s screenshot timeouts): 48/48 shots, exit 0, no page errors.
- Camera probe `screenshots/_camcol.mjs` before (e0f6b24, :8096) / after (:8095): before-house shows the camera inside a cottage roof, after-house is clear; gate and dungeon look the same before and after. The numbers are only rough: headless ran at about 1 fps (1-20 samples per scene).
- 9 Oct Phase C: tsc clean; npm test 255/258 (3 known OG-card failures; new `scripts/score.test.mjs` 5/5: area->theme mapping,
  same-theme beds, equal-power crossfade law, fade times, theme well-formedness; `music-dwell.test` still passes on the new player).
- Offline renders (`screenshots/_render.mjs`, OfflineAudioContext 32 kHz mono, 14 s each -> `screenshots/audio/<theme>.wav`):
  none silent, none clipping. Peak/RMS dBFS: title -9.9/-19.6, oakstead -13.0/-24.7, field -11.5/-20.8, forest -15.1/-29.2,
  clearing -17.3/-31.8, castle -11.8/-26.9, water -12.6/-25.6, fire -11.0/-25.7, dark -21.8/-36.7 (quiet on purpose),
  snow -14.1/-29.3, boss -8.9/-22.1, combat -10.8/-24.8.
- In-game switch probe (`screenshots/_musicswitch.mjs`): Oakstead -> oakstead, field -> field, castle -> castle, crater -> fire,
  back to meadow -> oakstead (spawned in town): 5/5 after the C1 fix (2/5 before it), never more than 2 tracks, 0 page errors.
- qa-soak SETTLE=30, 3 cycles (shared :8080) with score probes: score tracks 1-2, score sources alive 2-22 (back to 4-6 at idle),
  Web Audio sources playing 6-24 (was ~60-72 with the old phrase scheduler), 2 AudioContexts, LEADS none, 0 page errors.
- Re-run against b08c3ca/78a71aa before Phase C: qa-paddock-bridge ok, qa-save-roundtrip ok, cam-test exit 0, walk-test exit 0, qa-motion-probe 7/7.

- 9 Oct Phase D: slider reload probe (`screenshots/_volreload.mjs`): music 0.4 / sfx 0.7 / voices 0.55 / ambient 0.25 survive a reload: ok.
- `scripts/sfx-sched.test.mjs` 6/6 (no steps at rest or with NaN, 2 contacts per gait cycle, hooves 4/2/3 per stride, gallop
  suspension, no burst after a hitch, gentle step levels). npm test 261/264 (3 known OG-card failures). tsc clean.
- SFX pack (`screenshots/_rendersfx.mjs` -> `screenshots/audio/sfx/*.wav`), after D1, peak/RMS dBFS: steps grass -30.1/-54.6,
  dirt -30.0/-52.6, stone -30.9/-54.8, wood -31.6/-52.4, snow -28.0/-51.6, water -29.6/-50.6, dungeon -31.3/-53.4, run-grass
  -28.1/-49.9, land soft -33.6/-59.8, hard -24.6/-50.0, hoof walk -26.7/-46.4, trot -24.6/-44.7, gallop -23.4/-40.9, stone gallop
  -22.1/-40.4, swing -29.7/-54.6, shield -22.2/-49.3, bow -30.5/-55.9, menu -35.2/-56.8. No clipping. Score renders unchanged.
- In-game SFX probe (`screenshots/_sfxprobe.mjs`, headless ~4 fps): walking 8 steps, standing still 0, waterfall gain 0.072 next to
  it / 0 far away, unmounted idle horse 0 hoofbeats, riding 2 hoofbeats (low fps) and 0 boot steps: 7/7.
- qa-motion-probe 7/7 after D2 (6/7 before: wall push 2 steps). qa-soak SETTLE=30, 3 cycles: listeners 173 flat, 2 AudioContexts,
  playing sources 16-22 flat (includes the ~8 persistent ambient loops), score tracks <= 2, geometries plateau 4555 (same as before),
  0 page errors.

## Tests not possible

- Real iPad / Safari performance and touch: no device here; headless Chrome + SwiftShader only (software GL, ~3–8 fps, shadows off, grass governor forced off unless pinned).
- Audio is never actually listened to: renders are checked by level (peak/RMS/clipping) only, so the musical quality is unjudged.
- Audio can only be checked structurally (node counts, play/stop calls via instrumentation); nothing is listened to.

### D-follow-up: SFX gaps (Oct 9)
- Footsteps +9 dB (BASE gains x2.8, caps 0.16/0.10): offline RMS ~-54 -> ~-44 dBFS, peaks -20..-23, no clipping.
- Run variant: shorter, brighter strike + toe scuff (run-grass -41 dB RMS). Climb grip/creak on each hand reach (climbPhase every pi).
- Sword impact layer (crack + body thump + ring) under every material hit; new pickup pluck; chest = lid creak + latch + thunk, then the existing chest sting.
- StereoPanner on waterfall and pond loops, panned from the camera's xz forward (`live.camFx/camFz`).
- Village murmur fades with distance from (VX,VZ) (full inside ~40 m, gone by 95 m) instead of an on/off area switch.
- Temple drones: grove/hollow = forest (leafy hush), ridge/spire = snow (thin high wind); no longer fall back to dark.
- Dusk overlap removed: insect layer only ramps in at night 0.55..0.8, birds stop below 0.45.

## Phase E/F — alive world + combat feel (9 Oct, evening)
- Audit: chimney smoke already exists (house.tsx `Chimney`, 7 fading puffs per chimney, on home/cabin/inn/eatery/smith/manor); fireflies existed only at the pond/fire pit (nightLife, fieldPlay); butterflies only 3-4 near the village; hit-stop (70 ms normal / 120 ms heavy, 12% time) and `sparkAt` hit sparks already on sword connect.
- E1 (2516eac) grass: per-blade travelling gust (phase from instance position) instead of whole-field lockstep; blades within 1.3 m bend away from the hero (`uPlayer` uniform, one vec3 per frame).
- E2 (aee70ce) flowers: 5.6k instanced heads nod in the grass's gust wave plus a small flutter (vertex shader only).
- E3 (0694eb1) `ambientBugs.tsx`: 24 instanced butterflies by day / 40 additive firefly points by night, at hash-picked 12 m patch cells around the hero (off ponds and paths), culled beyond 30 m, hidden in houses/caves/dungeons; patch list rebuilt only on cell change.
- F1 (56ebafb) hitbox/visual agreement: `foeBodyR(kind)` from the visual scale constants. Bug: nag (x2.15) and leftover (x2.05 champion) looked 1.6-1.7x a fang but had zero extra reach, so swings at their visual edge whiffed; remainder had 0.45 (visual says 0.29), warden 0.45 (visual 0.53). Derived from scale constants, not a measured bounding box. Hit-stop (70/120 ms) and spark on connect were already in place, left as is.
- 9 Oct E/F tests: tsc clean after every step; npm test 261/264 (same 3 OG-card failures). Combat probe (`screenshots/_combatprobe.mjs`, :8080, nearest meadow foe, at (88,-96)): 3/3 (flash +1, knockback 7.2 m = the designed v0*T/2, defeated after 6 flashes, 0 page errors). Probe fixes: it measured knockback from the first swing even when that swing whiffed, and sampled ~2 s too late (foe had chased back): first run 1/3, now re-arms until a hit lands and tracks max slide during the swing window.
- E3b (f28ad64) butterfly wings 1.5x (34 cm span): 22 cm read as specks in the day screenshot.
- E4 (2610ccc) chimney smoke audit: smoke puffs already existed (7 per chimney, rising/widening/fading). Bug: Chimney sat at a fixed y=5.45 but StoryRoof rises with depth, so on deep houses the stack and smoke were inside the roof: inn (d 14.2, roof 7.9 m at the stack vs stack top 6.9), eatery (d 28, ~13.2 m), smith/manor (~0.1-0.2 m buried). Now `chimneyY(d)` puts the stack 0.8 m proud of the roof surface. Hit-stop + spark on sword connect: already present (70/120 ms at 12% speed, `sparkAt` 6/10 sparks), unchanged.
- 9 Oct E/F probes (:8080): qa-motion-probe 7/7 (at 33ba964). `_sfxprobe` first run 6/7 ("waterfall silent far away" FAIL, gain 0.059 still decaying at ~4 fps), re-run at 0938711 7/7. qa-soak SETTLE=30, 3 cycles (0938711): listeners 173 flat, 2 AudioContexts, scene objects ~8.6k flat, textures 11->22, 0 page errors; lead flagged: geometries 3125 -> 5791 (cycle 3) -> 7408 (settle+15) -> 5261 (settle+30), i.e. still falling at the end of the settle, consistent with A10 deferred dispose; not proven either way without a longer settle.
- Screenshots: `screenshots/e-butterflies-day.png`, `e-fireflies-night.png`, `e-chimney-smoke.png` (inn, after E4), `f-hit-frame.png` (from the combat probe). Shot script `screenshots/_e135shots.mjs` (untracked).

## Phase G — discovery (9 Oct, night)
- Audit: secrets pay out through ~24 local `pay(n, key)` copies, each guarded by `live.smashed[key]` (saved); there was no shared "found" moment, only `sfx.ok()`.
- G1 (93cedd7) `world3d/discovery.ts secretFound(key)`: own per-key Set (fires once even if a caller drops its guard), `sfx.secretFound` (new original G-major rising arpeggio + shimmer, ~0.6 s, dev counter `secretFound`), 14 gold sparks via `live.hitSparks`, `SecretToast` in Hud.tsx (whisper board style, gold rim, 2.2 s slide/fade, reduced-motion safe). Called from every keyed `pay()` after the smashed flag is set; puzzle logic untouched.
- G2 (f4a1036) bombable rocks: hairline branch crack (2.8 cm) off the existing dark crack + 3 shed pebbles at the foot; bombed grotto holes now also fire `secretFound` (once per `hr:` quest id).
- G3 (c553139) climbable vine faces: stems ~10% greener, sway 0.025->0.03 rad plus an intermittent gust flutter and slight forward/back breathing (group transform only, no new meshes); climb-top prizes fire `secretFound`.
- G4 (04c0229) the 35 meadow nooks fire `secretFound` on payout; `glintNooks()` exported for the treasure glint.
- G5 (802efa5) `clues.tsx` (meadow): draft dust motes (6 per spot, max 6 spots within 22 m, 1 Points draw) leaking from grotto-hiding rocks and the hidden-mouth rocks; additive star glint on up to 8 unfound chest/dirt nooks, visible only within ~35 deg of a per-spot facing and 28 m, day only; two trails of short-stride, high-jitter faint prints toward the pale tree (-18,-138) and the cracked stump (-46,-128). No puzzle logic touched.
- G6 (14a354d) bug: the toast sat 88 px left of centre (Tailwind's `-translate-x-1/2` uses the `translate` property, stacked on the keyframe's translate(-50%)); now one transform in CSS.
- Discovery probe `screenshots/_discprobe.mjs` (:8080): blasts the "rubble" bomb nook 4 times: 4/4 (one key `nk:rubble`, `secretFound` chime count exactly 1, toast shown, toast gone afterwards), 0 page errors. A talk-nook attempt ("spoon") never triggered in headless (another talk consumer or the near-hint gate wins the queued talk first), so the probe uses the bomb nook; not investigated further. Toast screenshot uses a frozen clone of the live toast because a SwiftShader screenshot takes longer than the 2.2 s toast.
- H1 (64c5760) TouchPad: the action button showed a big "Talk" everywhere. Now it is big, named and pops in (0.22 s) only when something is there (NPC, horse -> Mount, chest -> Open, house, pet, bed, chair, mail, or a secret's near-hint -> Look); otherwise a faded 56 px "Look" so hidden talk-secrets stay reachable. Touch targets: small 56 px, big 73.6 px (both >= 44).
- H2 (faee03b) Backpack: plank-board background (same gradient as WareBoard), 0.16 s open (fade + rise), selected item gets the shop's gold ring (#ffd54a border + dark gold halo) and an outward pulse ring; removed `packGlow`, which pulsed the selected item's own opacity down to 45%.
- H3 (13c40bb) bug found by the touch probe: on touch devices TouchPad's transparent camera-drag zone (z-20, right 62%, full height, later in the DOM) sat over the top HUD bar (also z-20), so the Backpack and Map buttons could not be tapped on iPad. Top bar now z-30.
- Touch/UI probe `screenshots/_touchprobe.mjs` (Playwright touch emulation, 1180x820, hasTouch/isMobile, :8080): 12/12 after H3 (7/8 before it). Covers: touch pad shown; all 10 action buttons >= 44 px (56-81 px); idle action is a faded Look; the hero's screen spot is only the transparent drag zone; Mount appears next to the horse and a tap mounts; Backpack button 96x44 and a tap starts its math gate; pack opens, selected item has the #ffd54a ring at full opacity; keyboard ArrowRight moves the selection, Escape closes. 0 page errors. Mouse: the combat probe's click + keyboard swings (Phase F) are the only mouse coverage. Controller: the code only uses the Gamepad API for rumble (no gamepad input), so nothing to test. Real iPad/Safari not tested.
- 9 Oct G/H final: tsc clean; npm test 261/264 (same 3 OG-card failures). Screenshots: `screenshots/g-clue-rock.png` (grotto rock: crack, hairline, pebble, 6 draft motes drawn), `g-secret-toast.png`, `h-inventory.png` (iPad 1180x820, plank backpack + gold ring), `h-ipad-hud.png` (touch HUD, faded Look), `h-ipad-mount.png` (Mount button by the horse). Scripts `_discprobe.mjs`, `_touchprobe.mjs`, `_clueshot.mjs` (untracked).
- Open / not done: the backpack's math gate (and other quiz screens) still use the plain parchment keypad style, not the plank boards; the glint and the odd-print trails have no screenshot of their own; motes render as square points (no sprite); the talk-nook path did not trigger in headless (see G6); real iPad/Safari, mouse-only menus and controller input untested (no gamepad input in the code).

## Final run (9 Oct, late)
- F-1 (590282e) draft motes: soft round sprite (32 px radial canvas texture, alphaTest) instead of square GL points; 9 cm.
- F-2 (94d8a55) real bug, "spoon" (and every talk-type nook): (a) the hero controller's useFrame runs before Nooks and calls consumeTalk() every frame, so the queued press was always eaten (dev aid `window.__talkBy` showed WorldCanvas.tsx:2625 taking it); when none of its branches use the press it now stamps `live.spareTalkT`, and nooks take a fresh (<0.12 s) spare. (b) nooks' handsFree() and the near-hint also required `!live.listen`, so any unread listen line (e.g. "Day 1. The vale kept a seat for you." until Q is pressed) blocked all talk nooks and their hints; dropped. Discovery probe now 5/5 (spoon by talk with the listen line pending, chime once; rubble by bomb, chime once; toast once). Not fixed, noted: other world talk spots that call consumeTalk() after the hero (e.g. fieldPlay talkOk) may have the same ordering problem; not audited.
- F-3 (40b11c2) quiz/math screens (FightOverlay, used by the backpack/door/chest/fight gates): tray on the shop plank boards with a gold top rim, keys/backspace/close as dark wood with gold rims and cream 24 px digits, press-down on :active; answer field cream on gold. Worksheet/scratch area left parchment (finger-writing contrast). Class names only; no handler changed.
- Final QA (fresh `npm run dev` on :8080 at 14a7774, run in sequence): tsc clean; npm test 261/264 (3 known OG-card failures); qa-paddock-bridge RESULT ok; qa-save-roundtrip RESULT ok; cam-test exit 0; walk-test exit 0; qa-motion-probe 7/7; _sfxprobe 7/7; _combatprobe 3/3; _discprobe 5/5; _touchprobe 12/12; _volreload RESULT ok; _musicswitch 5/5. All 0 page errors.
- Final soak (SETTLE=120, 3 cycles): listeners 173 flat throughout; 2 AudioContexts; scene objects 8564 -> 8757 (~flat); textures 15 -> 22; programs 90 -> 141 peak -> 112; heap 192.7 -> 292.4 MB peak -> 225-226 MB from settle+45 s on; geometries 3205 -> 7890 (cycle 3) -> 8182 -> 5505 -> 4632 at settle+45 s and flat at 4632 to settle+120 s. The probe still prints "LEADS geometries +1642" (end vs boot), but the curve is a plateau of first-visit cached assets (earlier runs plateaued at 4555-4592), not growth. audioNodes is a cumulative create counter. 0 page errors.
- Final regression sweep (`screenshots/_sweep.mjs`, GFX=low, fresh :8080): 48/48 shots, exit 0, no page errors (`screenshots/overhaul/sw-*.png`); spot-checked grassLow and shopA by eye, no visible regression. Shots were looked at only partly (2 of 48).

## Numeria 135 summary

**What changed (A–H, ~50 code commits on `visual-overhaul`, nothing pushed)**
- A, bug hunt: new probes (floating props, long-session soak, motion) and fixes for floating/buried props, NaN warps, per-frame allocations, a per-remount texture leak, gable geometry churn, and music bed flapping (dwell plus hysteresis).
- B, movement: gait and footsteps follow real ground speed; turn lean from the actual yaw rate; slope stance; jump phases; per-surface gait; eased dismount; pose blends on state changes; camera sight-line lift and collision pull-in; horse walk/trot/gallop with live reins.
- C, music: an original procedural score (title, Oakstead, field, forest, clearing, castle, water/fire/dark dungeon, snow, boss, combat) with equal-power crossfades and persistent volume sliders.
- D, SFX: footsteps on foot contact for each surface, hoofbeats per gait, panned waterfall/pond, distance-faded village murmur, a sword impact layer, chest/pickup/climb sounds.
- E, alive world: grass waves move across the field in bands and bend away from the hero; flower heads nod; butterflies by day and fireflies by night at flower patches; chimneys clear the roof so their smoke shows (they were buried in deep roofs).
- F, combat: foe hit reach follows the visual size (nag and leftover had none); hit-stop, sparks, flash and knockback confirmed.
- G, discovery: one "Secret found" reward (an original rising chime, gold sparkle, toast) that fires once per secret. Subtle clues: hairline crack plus pebbles on bomb rocks, livelier vines, soft draft motes at hidden passages, a treasure glint seen only from some angles, odd prints toward two secrets. Talk-triggered secrets work again.
- H, UI: a contextual touch action button (Talk/Mount/Open/…), Backpack/Map tappable on touch, the backpack on the shop plank boards with the gold-ring highlight and a quick open, and the quiz keypad on plank with wooden keys.

**Noticeably better**: walking and riding feel grounded (no running in place, no foot sliding, no stuck swings); the camera no longer clips into houses; music no longer restarts or flaps at boundaries; the meadow moves (wind, bugs, smoke); secrets have a payoff; the iPad HUD is usable (Backpack/Map tappable, actions only when relevant).

**Bugs fixed in E–H (beyond the A/B/C/D lists above)**: chimney stacks and smoke buried in deep roofs; nag/leftover hit reach not matching their size; secret toast off-centre; Backpack/Map untappable on touch; the selected backpack item faded to 45%; the talk press always eaten by the hero controller before hidden spots saw it; any unread listen line blocking every talk secret and its hint; the combat probe measuring a missed swing.

**Final tests (fresh dev server, 14a7774–final)**: tsc clean; npm test 261/264 (3 pre-existing OG-card failures); qa-paddock-bridge ok; qa-save-roundtrip ok; cam-test exit 0; walk-test exit 0; motion 7/7; sfx 7/7; combat 3/3; discovery 5/5; touch 12/12; volume-reload ok; music-switch 5/5; soak SETTLE=120 x3: listeners flat 173, 2 AudioContexts, geometries plateau 4632 from settle+45 s, heap ~226 MB plateau, 0 page errors; sweep 48/48.

**Verified running vs not**
- Verified, in headless Chrome on SwiftShader (software GL, ~1–8 fps, shadows off): everything in the test list above, keyboard input, Playwright touch emulation at 1180x820, mouse clicks only incidentally.
- NOT verified: a real iPad, Safari/WebKit, real touch hardware or frame rate on device, a game controller (the code has no gamepad input, only rumble), and listening to any audio (sound was checked only by levels, counters and node counts). Only 2 of the 48 sweep shots were looked at by eye in the final run.

**Remaining**
- Other talk spots that call consumeTalk() after the hero controller (e.g. fieldPlay's talkOk) may have the same ordering problem fixed for nooks; not audited.
- No screenshot proof of the treasure glint or the odd-print trails.
- Soak "LEADS geometries" is still printed (end vs boot) although the curve plateaus; a longer multi-world soak would settle it.
- Real-device performance pass (iPad Safari), especially grass, the bug sprites and the toast/CSS animations.
- Audio quality review by ear.

## Run 136 (10 Oct): P1 audit, animals
- New probes: `screenshots/_p1probe.mjs` (diagonal/locked-diagonal speed, drift, jump mash, wall jump hang/roof pop, roof-from-below, dry-land swim grid, pond swim, horse into a house), `_henprobe.mjs`, `_sheepshot.mjs`, `_townshot.mjs` (untracked).
- Fixed: horse nose/rump went 0.63 m into houses (only the rider point collided); Z-target forward+strafe added up (diagonal faster); a jump tap was dropped when a slow frame had already started a crouch.
- No suits or lantern exist (dungeons give gems): not built, see checklist.
- Chickens: `henBrain.ts` state machine (idle/peck/look/step/wander, sidestep, flee with cooldowns, home leash, obstacle turn-away), pooled feathers (`henFeathers.tsx`, 18-instance single draw), head pivots. Rage swarm and carry/throw unchanged.
- Sheep: `sheepBrain.ts` flock (graze head-down, amble, cohesion/separation, shy trot, eased speed), clear of the horse.
- Tests: tsc clean; npm test 267/270 (3 known OG-card); hen-brain 4/4; sheep-brain 2/2; _p1probe 10/10; _henprobe 2/2; qa-motion-probe 7/7; qa-paddock-bridge ok.

## Run 136b (10 Oct): temple relics, face, horse, fangs

- Relics (additive, gems unchanged): `src/game/relics.ts` (pure rules), store/saves fields `hasWaterSuit`, `hasHeatSuit`, `hasLantern`, `wearSuit` (old saves default to none; a held jewel grants its relic on load). Granted once at the temple gate next to the jewel (OverworldScreen onGate). Backpack entries + icons; suits are "use" to wear/take off.
- `world3d/relicPlay.tsx`: breath meter (deep meadow swimming, 20 s, gentle damage, never the last heart, `components/AirMeter.tsx`), lava heat zones (crater/hollow pools, shimmer wisps, warning, 1 heart / 2.2 s), hip lantern mesh. `dungeon.tsx` DungeonFill becomes the warm lantern light when owned in cavern/dark temples (still one light).
- Hero: SUIT_LOOK recolours (water blue-green, heat red). Faceted nose geometry (lush/face.tsx). Hair locks bend along the scalp (hairLocks.ts); boy default hair is the new "Side part".
- Horse: stirrups. Fangs: verified attached (_fangcheck 6/6), no change.
- Tests: relics.test 3/3, npm test 270/273 (3 known og:image), _relicprobe 8/8, _fangcheck 6/6, _horseshot reinOk.

## Run 137
- Terrain: house pads flattened to their centre height (`fieldHeightRaw` + `settleHousePads`, TERRAIN_REV 64). _housecheck: 17/24 buildings exact.
- Temple gates moved inside the heartland ridge: marsh (-92,-160), crater (172,-104), with stone trails. `_templereach` walks from spawn and enters both (crag still needs bombRock).
- Face retake: screenshots/face6-sheet.png.

## Run 138
- Pads share heights where they touch; eatery pad + retaining wall. Marsh gate -> (-84,-176). Hero mouth as relief geometry.
- Castle battlements, drawbridge seams/beams, link chains. NPC + foe turn rates; foe patrol/detect/leash, windup by kind.
- _dungeonwalk: 13 temples, 131 door checks + 3 exits pass. Swim entry splash, camera above surface, higher swim pose.
