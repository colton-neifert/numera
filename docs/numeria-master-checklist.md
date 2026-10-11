# Numeria master checklist

Status: ok / wip / todo / bug. Verified: how (probe, screenshot, code read) and date. Issues: open problems.

| Area / system | Status | Verified | Issues |
|---|---|---|---|
| Player (hero controller, WorldCanvas.tsx) | ok | qa-motion-probe 7/7 (9 Oct) | P1 audit this run |
| Movement physics (speed, drift, jump, landing) | ok | screenshots/_p1probe.mjs 10/10 (10 Oct) | fixed: Z-target strafe+forward summed (diag faster); jump tap eaten by a hitch-frame crouch. Probe speeds are wall-clock ratios at ~3 fps |
| Hero face and hair | ok | CharLab face7-sheet (10 Oct) | faceted nose, sculpted cheeks/chin/jaw, side-part hair; mouth is now relief geometry (lip rolls + dark valley, lit), not ink. Villagers keep ink mouths |
| Horse (riding, gaits, reins, dismount) | ok | _p1probe horse; _horseshot reinOk=true (10 Oct) | stirrups added (leather + iron under each boot); house fix from earlier. Screenshots cluttered by town props (signpost in left view) |
| Camera (sight line, collision) | ok | _camcol, motion probe (9 Oct) | — |
| Sun Meadow (overworld) | ok | sweep 48/48 (9 Oct) | — |
| Oakstead (village) | ok | _housecheck 21/24 exact (10 Oct), eatery-wall*.png | touching pads share one height (shop/smith/manor seams gone); Pell's table pad matches its 32x28 footprint, dry-stone retaining wall (solid) where it cuts the hill. Left: keep/jail/shrine stone bases (castle side, not houses) |
| Oakstead Field | ok | sweep (9 Oct) | — |
| Castle / moat / drawbridge | ok | qa-paddock-bridge ok; screenshots/castle/*.png (10 Oct) | continuous instanced battlements on keep, upper hall, gatehouse wings (were 3-5 lone merlons); drawbridge plank seams + under-beams; chains are links with anchor plates at the posts, pivot at the hinge. Still: only ~5 m of the 4 m wide bridge shows outside the gatehouse, so it reads big but not enormous; widening means rebuilding the gate passage |
| Walls and passages | ok | sweep | — |
| Trees | ok | float probe | — |
| Grass (GrassTerrain segs fixed) | ok | E1 shots | do not raise segs |
| Rocks and cliffs | ok | float probe A1 | — |
| Water and swimming | ok | _swimprobe 4/4 (10 Oct), swim-entry/surface.png | entry splash + ripple once when wading in (0.9 s cooldown), camera held above the surface, swim pose rides 0.55 m higher so head and shoulders clear the water |
| Chickens | ok | hen-brain.test 4/4, _henprobe 2/2, screenshots/hen-flee.png (10 Oct) | rage swarm kept as before; feathers small at distance |
| Sheep and animals | ok | sheep-brain.test 2/2; screenshots/sheep-graze.png; in-game calm 5/8 moved (10 Oct) | in-game sprint-shy not shown (hero blocked at the pen, test covers it); secrets SheepFlock/SheepRun/townSheep left on their own code |
| NPCs and dialogue | ok | sweep run4; npcs/square.png; _npcturn (10 Oct) | turn rate capped (5.5 rad/s adults, 7.5 kids), no more snapping on talk start/end; they already collide with houses, village props, sheep and each other (blockNpc) and keep their errand after talk; roles read by kit (guard/apron/overalls/scholar...) and kids at 0.78 scale. Run 139: _npcturn 3/3 (talk via E + right answer: oak4 eased 1.56-2.33 rad, worst single frame 0.385 rad). Fixed: hitch-frame dt let a talk start swing 3.1 rad in one frame (turn dt clamped 0.07 s); remount reset yaw to `facing` (nora 1.17 rad jump). Probe: only the first talk of a run starts (later E presses don't open a quiz), not chased |
| Enemies and fangs | ok | _combatprobe 3/3; _foestates 3/3; _fangcheck 6/6 (10 Oct) | states: patrol round home (new; also in town), detect hiss 0.42 s (new), kind-specific approach (charge/hop/lunge/circle/hide/flee/spit), windup by kind (0.2-0.34 s), 1.08 s recover, 0.42 s stun + slide, topple + poof. Leash home after a chase. Damage unchanged |
| Combat | ok | _combatprobe 3/3 | — |
| Footprints | ok | code read | — |
| Green-water dungeon -> water suit | ok | relics.test 3/3, _relicprobe (10 Oct) | added: Water Suit granted once with the sapphire (marsh gate, now at -92,-160 inside the ridge), blue-green outfit, removes the new breath meter (20 s, deep meadow swimming only, 1 heart per 2.5 s when empty, never the last heart). Retake in open ground: screenshots/watersuit-sheet.png |
| Fire dungeon -> heat suit | ok | _relicprobe heat 3/3 (10 Oct), screenshots/relic-heat.png | added: heat zones = crater/hollow lava pools + 1.8 m; shimmer wisps, warning hint, 1 heart per 2.2 s, never the last heart; Heat Suit (red) removes it |
| Dark dungeon -> lantern | ok | _relicprobe lantern (10 Oct), relic-lantern.png vs relic-nolantern.png | added: Lantern from the cavern gate, hangs on the left hip; in cavern + dark temples the one personal dungeon light turns into a warm 16 m lantern light at the hip. No screen overlay |
| Items and inventory | ok | _touchprobe 12/12; _relicprobe save/continue (10 Oct) | Water/Heat Suit (use = wear/take off) and Lantern in the pack with new icons; old saves holding a jewel get its relic on load |
| Audio (music, sfx, ambient) | ok | renders by level only | not listened |
| UI and iPad | ok | _touchprobe 12/12 | no real device |

| Temple gates reachable | ok | _templereach 10/10 (re-run after the marsh move, 10 Oct), screenshots/gates/*.png | marsh mouth moved (252,-462) -> (-84,-176), bank by the stream south-east of the village pond (first spot -92,-160 sat on the hollow-trunk secret); sealed crag (640,-260) -> (172,-104), east foothills off the Stone Road. Both were outside the ridge with no way in. Stepping-stone trail from the nearest path. Map/quests/ReturnGates/songs/crag collider all read TEMPLE_GATES. Walked from spawn: marsh enters; crag blocks until bombRock, then enters |

| Dungeon room QA | ok | _dungeonwalk 131/131 + EXIT 3/3 (10 Oct) | all 13 temples: every locked door blocks (plates/switch/key/key2/boss/pads/eyes/far/shortcut), every door gap passes once open, camera never leaves the temple box. Exits: 9d96776 points marsh/crater at their own gates (verification in run 139) |

## Next up
1. Re-run _dungeonsolve marsh/cavern/crater now that page reloads are fixed (stones now stop at walls; crater stones need the door-gap route), with the award-once + save/continue checks.

## Run 139 (10 Oct)
- 314f349 NPC turn dt clamp + yaw resume on remount (_npcturn: cap + single-frame checks pass; turn check rewritten, rerun pending).
- b097587 overworld colliders (village props etc.) gated off in temples: a village prop blocked the Sun Hollow hub's east wing (east switch + small key unreachable).
- 793bdf0 Sun Hollow jewel pedestal was at lastRoomZ-14, 6 m behind the back wall (splitZ(11) = lastRoomZ-7.6): emerald + Lantern unclaimable on foot. Moved to lastRoomZ-4.5; walk-on claim confirmed by _gemdbg (warp to the last room, walk south: emerald true).
- _dungeonsolve cavern (before 793bdf0): plates, east switch, small key, hub door all PASS with real input; back half forced (rt.unlocked); jewel FAIL (the wall above).
- screenshots/_pedestals.mjs (static, pedestal + 1.2 m approach on free floor between the last split and the back wall): ALL PASS 13/13 after 793bdf0 (cavern was the only outlier).
- _swimprobe 4/4 (entry, float depth 1.22, one splash, camera above). _diveprobe 4/4 after making it wait for the dive/surface eases (headless ~3 fps: diveU only reached 0.86 in 2.2 s) and not swim forward (that beached the hero); camera drops ~2.5 m under, tint on, air 20 -> 16.1 while under and refills after. Shots: screenshots/swim/dive-0-surface.png, dive-1-under.png, dive-2-side.png.
- Shots (screenshots/_drawshots.mjs, sheet screenshots/bridge/draw-sheet.png): bridge/draw-far-day, draw-far-night, draw-close-day, draw-close-night; gates/exit-marsh, gates/exit-crater (where the exits land). By day the wide deck reads big and spans the moat into the passage. At night the bridge is raised by design (Colton), so the night shots show it raised; no fix. Coins went 695 -> 713 across the warps in this probe (something picked up on the way); not chased.
- +18 coins in the screenshot warps: screenshots/_coinprobe.mjs (wraps addCoins) showed dusk +6, then dawn +6 twice, all from wonderPack. Dusk is once per day; dawn was keyed by play-seconds, so it paid 6 coins and fired a new "Secret found" at every dawn (and every time the clock crossed dawn). Real duplicate. Fixed: dawn keyed once per day like dusk (commit "Dawn reward"). Re-run: dusk +6, dawn +6, no third payout (+12 total).
- Foes: collideFoe ran the keep, village props and meadow trees/rocks inside temples and no temple walls; now temple walls only (a731f40). Camera already goes through collideWorld (gated). Villager steering (blockNpc) is meadow-only by design. Not behaviour-tested in a temple beyond tsc.
- End of run: tsc clean; npm test 270/273 (3 known og:image).
- Mid-run page reloads: /tmp/dev.log showed "page reload docs/numeria-master-checklist.md" on every checklist edit (and styles.css updates on probe/doc edits) at the times probes died. Watcher now ignores docs/, screenshots/, scripts/ (vite.config server.watch.ignored) + Tailwind @source not; after a dev-server restart, editing the checklist and a probe logs no reload. styles.css output unchanged (same md5).
- Temple collider leaks: screenshots/_templeleaks.mjs (static, 1 m grid over every temple's walkable floor) found meadow colliders on all 13 temple floors: trees 197-276 cells, creek 52-58, climb walls 16-26, rocks 7-16, log 8, glade/stone in cavern. Also the meadow NPC spots (live.npcPos) collided in temples. All gated off with the b097587 pattern (commit above). _leakwalk marsh: walking north across the creek strip at (-30.45,-139..-130) FAILS before (stuck at -137.38), PASSES after; across a tree spot (-46.45) passes both (deflected 0.15 m before). Not fixed: anything outside collideWorld (e.g. foe/NPC movement or the camera) using these lists in temples; not audited.
- "Only the first talk opens": the probe, not the game. It closed talks with E/Escape (the dialog takes Space/Enter/A), Enter is ignored while a line is still typing (32 ms/char, slow headless), and "hear this again?" defaults to Yes, so Enter-mashing restarts the talk; then it forced live.talking off while the dialog stayed open. Probe now waits for typing, presses Enter, and clicks No. _npcturn ALL PASS 4/4: oak4 then tallow both opened (oak4 closed properly first), worst single frame 0.525 rad, eased turns 1.56 / 3.07 rad. No game change.
- Stone softlock audit: stones are shoved along the hero's motion whenever within 1.45 m (so walking away drags one back off a wall: no permanent wedge), and re-entering a temple builds a fresh runtime (all stones reset). Real bug: stones ignored walls and shut doors (only a +-66 box), so one could be lost through a wall. Fixed (commit above); _stonewall: crater fb2 shoved into the door-0 wall stops at z 9.71 (wall 8.4), walking away pulls it to 10.07.
- Fast checks at 7e6bf04 (23:30): tsc clean; npm test 270/273 (3 known og:image); qa-paddock-bridge RESULT ok (no expectation change needed); qa-save-roundtrip RESULT ok.
- _templereach ALL PASS (both routes from spawn; marsh exit lands at (-84,-171.5), crater at (172,-99.5), both 4.5 m outside their own gates; crag blocks until bombRock).
- _sweep (GFX=low): 48/48 shots, exit 0, no page errors (screenshots/overhaul/sw-*.png; not reviewed by eye this run).
- Crater pedestal quick check (screenshots/_gemdbg.mjs crater: rt.unlocked + warp to the last room, then walk on): ruby + Heat Suit granted (auto-worn); walking back on changed nothing (coins 695 flat); save -> reload -> Continue: ruby + Heat Suit still held, back in crater.
- _dungeonsolve crater: eye switch + door 0 PASS with real input; the stone pushes run ~1 m/min headless and never finished in 4 attempts (the stones start 1.6 m from the door-0 wall; only route is via the door gap). Not a verified solve.
- _dungeonsolve marsh ALL PASS (real pushes/switch/key/eye order, jewel+Water Suit on pedestal), before once/persist checks were added.
