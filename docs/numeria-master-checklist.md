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
1. Full real-input crater solve (door-gap stone route, ~1 h headless) and the Sun Hollow back half; award-once/persist already pass for all three jewel temples.
2. Horse: not following up stairs / into tunnels needs a clear message; untouched.
3. Tree variety and trunk collision; untouched.
4. Chest/door/horse prompts through walls (only NPC Talk was fixed); real key auto-repeat on 1/2 needs a manual check.

## Run 139 (10 Oct)
- 314f349 NPC turn dt clamp + yaw resume on remount (_npcturn: cap + single-frame checks pass; turn check rewritten, rerun pending).
- b097587 overworld colliders (village props etc.) gated off in temples: a village prop blocked the Sun Hollow hub's east wing (east switch + small key unreachable).
- 793bdf0 Sun Hollow jewel pedestal was at lastRoomZ-14, 6 m behind the back wall (splitZ(11) = lastRoomZ-7.6): emerald + Lantern unclaimable on foot. Moved to lastRoomZ-4.5; walk-on claim confirmed by _gemdbg (warp to the last room, walk south: emerald true).
- _dungeonsolve cavern (before 793bdf0): plates, east switch, small key, hub door all PASS with real input; back half forced (rt.unlocked); jewel FAIL (the wall above).
- screenshots/_pedestals.mjs (static, pedestal + 1.2 m approach on free floor between the last split and the back wall): ALL PASS 13/13 after 793bdf0 (cavern was the only outlier).
- _swimprobe 4/4 (entry, float depth 1.22, one splash, camera above). _diveprobe 4/4 after making it wait for the dive/surface eases (headless ~3 fps: diveU only reached 0.86 in 2.2 s) and not swim forward (that beached the hero); camera drops ~2.5 m under, tint on, air 20 -> 16.1 while under and refills after. Shots: screenshots/swim/dive-0-surface.png, dive-1-under.png, dive-2-side.png.
- Shots (screenshots/_drawshots.mjs, sheet screenshots/bridge/draw-sheet.png): bridge/draw-far-day, draw-far-night, draw-close-day, draw-close-night; gates/exit-marsh, gates/exit-crater (where the exits land). By day the wide deck reads big and spans the moat into the passage. At night the bridge is raised by design (Colton), so the night shots show it raised; no fix. Coins went 695 -> 713 across the warps in this probe (something picked up on the way); not chased.
- _dungeonsolve marsh, full real input (after the reload + stone fixes): all doors/plates/switch/key/eye-order PASS and walking onto the pedestal gives sapphire + Water Suit; the claim moves the game to the hub screen, which the probe now expects. Award-once + persistence, FAST=1 (solve skipped, doors opened via rt.unlocked, warp to the last room; disclosed): marsh, cavern, crater ALL PASS each: jewel + relic claimed, pedestal empty on re-entry, exactly 1 gem + 1 relic grant (store subscription), both held after save -> reload -> Continue (back in the temple; Water/Heat Suit worn). Crater and cavern-back-half real-input solves still not completed headless.
- Final checks (fresh): tsc clean; npm test 270/273 (3 known og:image); qa-paddock-bridge RESULT ok; qa-save-roundtrip RESULT ok; _sweep GFX=low 48/48, exit 0, 0 page errors (shots not reviewed by eye).
- Rapid item switching: screenshots/_itemswitch.mjs: 15 taps of 1/2 30 ms apart end on the last pick (holding + shieldUp agree), PASS before and after. Holding 2 equips once, but Playwright's keyboard.down never auto-repeats, so this probe can't reproduce the repeat; the e.repeat guard is from reading the code (each repeat re-ran holdTool + sfx.equip). live.drawing is set but never cleared or read (dead state), left as is.
- Talk prompt through walls: screenshots/_wallprompt2.mjs (hero by a house wall at (6.44,-126.13), 40 s, counts frames where nearNpc has a house wall in between): before 6/6 walled frames offered oak4's Talk, after 0/8. Fix: house/keep wall check on the NPC pick (stalls and fences still allowed). Chests/doors/horse prompts not checked.
- Temple leak audit, rest: camera collision marches the hero->camera line through collideWorld (gated since df95935), so no leak; villager steering (blockNpc, meadow houses/village/sheep) only runs for meadow villagers, and fieldActors/temples mount no villagers. No change.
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

## Run 8 (horse limits, prompts through walls, trees)
- [x] Horse limits. The existing rules: actors.tsx threw you off on a rise over 0.95 m ("Too steep. She stops."), and WorldCanvas dismounts you near caves, gates and houses. The terrace stairs had no rule at all, since their collision is a smooth ramp. Now WorldCanvas halts her (you stay mounted, she can still turn and back up) at the foot of the terrace stair runs (`onTerraceStairs`) or on a rise over 0.8 m ahead, with one hint and a 4 s cooldown. The mouth and house messages now say "Too narrow for the horse. Hop off here." / "She waits outside. Hop off here." Probe `screenshots/_horselimit.mjs`: 3/3 PASS. She stops at x -43.98 before the lower stairs with one message; on the approach to the marsh mouth she halts on the rise at z -166.7 with no bolt.
- [x] Prompts through walls. The mount prompt (`nearHorse`) and chests now use the same `solidWallBetween` rule as 0a9474b. Signs and notes already went through the NPC loop that has the rule. The house door prompt now shows only from the door's own side (`nz > front - 0.05`), so you no longer get it from behind or around the house. Probe `screenshots/_wallprompt3.mjs` checks each one across the keep's SE corner against a same-side control, plus Pip's house back vs front: 8/8 PASS.
- [x] Re-verified at cca29b1 (2:30 AM CT): _horselimit 3/3 PASS, _wallprompt3 8/8 PASS.
- [x] Trees audit (`screenshots/_treeaudit.mjs`, shots in `screenshots/trees/`). Meadow trees come from two systems. (a) BroadTrees: 184 solid trunks across 8 silhouettes (oak/wide/tall/crooked/short/young/pine), instanced and already varied, sitting on sampleH-0.05. They had NO collision, so you walked through every trunk. (b) N64Grove: draws 28 of the 445 `TREES` spots, all one oak silhouette, but collision used all 445, so 417 of them were invisible 1.2-2.3 m posts (135 within 400 m of spawn). The old code stopped you in open grass at (-94,-140.2). The grove's ground gap is 0.00, so no trunks float.
  Fix: a `treeSolids` registry filled only by the renderers. The radius is the trunk base x scale x 1.15, not the canopy, and saplings or bushes under 0.3 m stay walk-through. The hero and foe colliders both use it. The grove now mixes 7 kinds (apple trees stay oaks).
  Results: the old invisible spot is now walk-through (z -138.5 -> -144.26). A broad trunk (r 1.28) now stops you at 1.58 m. Shots: before/after/cmp-{ring,wide,grove0-2}.png. The broad forest looks unchanged (expected). The grove shots are poorly framed (the camera ignores shotCam), so they're weak evidence for the visual change.
  Follow-ups: APPLE_SPOTS still draws from all TREES (some may be invisible trees); the unused `treePerch` uses all TREES.
- [x] Final checks at 467b878: tsc clean. npm test 270/273 (the 3 known og:image failures: #108, #115, #116). qa-paddock-bridge RESULT ok. qa-save-roundtrip RESULT ok. _sweep finished every shot (exit 0, ~15 min, no errors logged).
- Next: check APPLE_SPOTS against the drawn trees; get grove shots with a real fixed camera (shotCam is ignored after a warp); horse halt at the cave mouths (nearCave path); fit the grove's per-kind scale against the shots.

## Run 9
- [x] Apples and trunks. Apple trees were picked as `TREES[i%6===2]`, but the grove only draws `i%3===0`, so all 22 grove apple trees were invisible. Now `groveSpots()` is shared: the apple trees are every other drawn meadow grove tree, plus the orchard tree (15 in all), and shaking a grove apple tree needs the grove to be drawn (cheap/iPad meadow skips it). Trunks: `outOfTrunks()` runs every frame (grounded, overworld) after any warp, so warp, spawn and Continue targets get pushed out of drawn trunks, including a tree that registers after the spawn. Probe `screenshots/_trunkprobe.mjs`: 12/12 PASS, but only 3 of the 5 trunk targets were real tests. Two warps were relocated far away (d 1237 m, 128 m, probably a safe-spawn fallback), so those two walk checks never got near a trunk. Valid cases: r 2.81 pushed to 3.11; r 1.00 to 5.1 (something else moved him there); r 0.79 to 1.09. Walking in from 4 sides never got inside the trunk.
- [x] Item icons (`screenshots/_iconsheet.tsx` + `_iconshot.mjs` -> `screenshots/icons/sheet-after.png`, 42 portraits). Fire Sword, Ice Sword, Throwing Knives and Throwing Axes had no art and showed the grey rock blob. They now have their own (tinted blade with flames or frost, a fan of 3 knives, 2 crossed hatchets). The Sun Jewel (id `emerald`) drew green, identical to a rupee, although it's orange in the world (content.ts #e07a28) and its blurb says orange; now it's orange. Every icon uses the same 96px rounded rect, so the borders match. Not yet audited: the held and world 3D models (next).
- [x] Rocks and cliffs (`screenshots/_ridgeaudit.mjs`, shots in `screenshots/rocks/{before,after,cmp}-*.png`). The heartland ridge mesh had a +6 m crag on single ~10 m columns (lone spikes), ±1.7 m vertical jitter at full strength on every row, and ±1.6 m radial jitter (stretched shards). Now the crag swells over ~3 columns, the vertical jitter (±1.1) scales with each row's share of the crest, and the radial jitter is ±1.0. It stays deterministic (hash-based), and the ridge collision is the analytic ellipse, so it's unchanged. Steep tris (rise/run > 3) went 407 -> 249, worst single-vertex lift 29.5 -> 25.7 m; the stretched count barely moved (102 -> 100). The visual change is subtle (cmp-east). The tall faceted wall behind Oakstead (cmp-north) is NOT this ridge; it's terrain-driven (likely the ridgeLift/heightfield), and changing it would move collision, so it's left for a separate pass. The loose boulders (dodecahedron with gentle noise) look fine.
- [x] Grass leaks (`screenshots/_grassleak.mjs`, which samples the app's own grass mask through the `window.__grass` hook). Before: house floors 6168/7445 sample points grew grass, rocks 250/270, roads (pathU > 0.55) 593/1547, keep + 2 m 38/1044. Causes: `setBareBoxes` was never called, so houses weren't masked; rocks weren't masked at all; sampleGrass is bilinear on a 1.5 m grid, so it bled across narrow roads; the keep was masked by a 17 m circle, which missed its AABB corners. Fix: meadowArt sets bare boxes (meadow houses + 0.3 m, terrace cottages, keep AABB + 2.5 m), and each blade gets an exact-point `grassBlock()` veto (road, keep road, bare boxes, rocks via 8 m buckets, unless the rock was blown up). The cost is once per tile build. After: 0 leaks in all four sets.
- [x] Grove re-shot with a fixed camera (`screenshots/_groveshot.mjs`). It re-sets shotCam every 150 ms and checks the camera really sits at the target (camOk true on all 3). Before = every grove tree forced to oak; after = the current kind mix. Shots: `screenshots/trees/grove-fixed-{before,after}-{0,1,2}.png` and `grove-fixed-cmp.png`. Tree 2 clearly changed (oak -> wide canopy). The grove trees are 13 m+ tall, so 30 m off still frames mostly trunk; shot 0's camera sits inside a neighbouring tree. A 60 m camera would frame them better.
- [x] Run 9 final checks: tsc clean. npm test 270/273 (the 3 known og:image failures: #108, #115, #116). qa-paddock-bridge RESULT ok. qa-save-roundtrip RESULT ok. _sweep 48/48 shots, exit 0, no errors.
- Next: audit the held and world 3D item models (only the icons are done); the tall terrain wall behind Oakstead (heightfield, collision-coupled); grove shots from ~60 m; re-run _trunkprobe on reachable trunks only (2 of its 5 warps got relocated).

## Run 10
- [x] 3D item models. Added a model sheet at `/charlab?who=items` (tracked dev route: the loose models lined up beside the hero; `&hold=<item>` sets what the hero holds). Probe `screenshots/_modelsheet.mjs`; shots `screenshots/models/{before,after}-sheet.png` and `{before,after}-hold-grid.png`. Worst issues fixed: the boomerang in hand was scale 1.72 (~1.6 m across, wider than the hero is tall), now 0.65 (~0.6 m); the thrown boomerang was 1.15 (~1.9 m), now 0.5. Rupees were a plain octahedron that read as a small jewel; they're now a long six-sided crystal, clearly different from the faceted temple jewels. OK as they are: the sword, bow, axe and pole sit in the right hand at a sensible size; the shield rides on the back when it isn't held; the chests stand on the ground; the jewels hover and glow (magical, so that's intended).
  Not covered: the sling and bomb in hand didn't show in the lab (probably needs the has-item flags); there's no separate world model for keys or the hip lantern in the sheet (HipLantern needs a temple world); the thrown knives and axes weren't shot in flight.
- [x] Terrain wall behind Oakstead. Raycasting from the camera showed it IS the heartland ridge mesh (`ridgeGeo`, 5190 verts), not the heightfield. Its collision is the analytic `collideRidge` band (ellipse ± thickness), separate from the mesh. Reshaped it into a stepped cliff: 8 rows (foot, wall, ledge, wall, ledge, crest, shoulder, outer foot). Each ledge shares its wall top's radial jitter, so the shelves stay level and turn grassy (the flat-face colour rule). The crest is a slow roll plus a broad crag swell (no per-column spikes), and the jitter is small and set per row. The feet are unchanged, so the mesh still meets the collision line. Probe `screenshots/_cliffshot.mjs` (fixed camera; walks south into the old edge from x = -60, -30, 0, 30, 60). Stops before: (-60,-170.49) (-30,-176.24) (0,-176.24) (30,-175.41) (43.47,-176.79). After: (-60,-170.49) (-30,-177.06) (0,-176.24) (29.88,-175.56) (43.47,-176.79). Nobody got past the old edge, so no new exits. The 0.8 m difference at x = -30 is headless walking variance (the collision code is untouched). Mesh metrics: 2422 tris; steep tris rose to 598 (the walls between ledges are vertical by design); single-vertex lift 25.5 m. Shots: `screenshots/cliff/{before,after,cmp}-{behind,angle,wide}.png`.
- [x] Grove re-shot from about 60 m (camera 58 m east, 16 m south, 12 m up): `screenshots/trees/grove60-after-{0,1,2}.png` and `grove60-after-strip.png`. Shots 1 and 2 frame whole trees (a wide-canopy oak in a mixed stand). In shot 0 the view is blocked by a wall right next to the camera.
- [x] Trunk probe on trunks you can actually reach near spawn (each one's approach warp has to land within 1 m of where it was sent): 5 trunks found at 13-45 m from spawn, 13/13 PASS. Each warp onto a trunk got pushed out to r + 0.3, and walking in from 4 sides got as close as r + 0.3 but never inside.
- [x] Run 10 final checks: tsc clean. npm test 270/273 (the 3 known og:image failures). qa-paddock-bridge RESULT ok. qa-save-roundtrip RESULT ok. _sweep 48/48 shots, exit 0.
- Next: the sling and bomb in hand, plus key and lantern models (the sheet needs has-item flags or a temple world); the thrown knives and axes in flight; the ring ridge's other sections at the openings (end caps); re-take grove shot 0 from a clear spot.

## Run 11
- [x] Model sheet leftovers (`screenshots/_modelsheet2.mjs` hand/front shots, `_flightshot.mjs`). Sling in hand: visible and sensible. Bomb in hand: hidden behind the head when held overhead (only the fuse spark showed), so it's now scale 1.45 and lifted, and it shows beside the head (`after-hand-bomb-front.png`). Thrown knives flew as fletched ARROWS (FlyingArrows ignored `kind`); the slot now swaps to a ThrowKnife mesh (x1.3, blade along the flight line) when kind is "knife". The probe confirmed the knife spawned, but the shot is blocked by a tree, so it isn't visual proof. Thrown axes: an existing 0.56 m spinning hatchet, fine; the probe couldn't throw one (hasThrowAxes isn't granted in the test save). Key pickup: a ring on a rod with no teeth; now it has a two-tooth bit (it hovers and glows as a magical pickup). Hip lantern (0.2 m, swings with your stride): fine.
- [x] Ridge end faces at the passes: no fix needed. `screenshots/_capcheck.mjs` (geometry check) found 140 cap triangles (5 openings × 2 ends × 7 row bands × 2), all facing into their gap (none culled from inside the pass). Each cap runs from the profile down to ground - 2 m, so the cross-section is closed. Shots from inside each pass, looking at both ends (`screenshots/_capshot.mjs`, `screenshots/caps/before-grid.png`): solid dark rock faces with no sky showing through; the arches/Beyond pieces cover the tops.
- [x] Interaction feel. I read the code but haven't watched these in-game.
  - Chests were already complete: the lid hinges open (eased, -1.85 rad); `revealItem(id, true)` sets `getItem`, so the hero does the item-overhead pose and plays the fanfare; the rare/normal chest sound fires once (chestUnlock is cleared the same frame); the glow fades in and out.
  - House doors were already complete: the door swings (-1.55 rad, eased), `sfx.open` fires once (the `opened` flag), and the house-entry transition (doorUse) fades out and back in (sleepFade 0 -> 1 -> 0).
  - WEAK, fixed: temple pressure plates and switches only changed colour. Plates now sink 3.5 cm when weighted and switch knobs press down 19 cm (eased); the switch already fires once (`!rt.switchOn` guard + say chime).
  - Running dust puffed on every grass step and on every step on temple stone. Now only when running on dirt, or on outdoor stone. It still uses the pool of 64 small puffs.
- [x] Sun Meadow composition (`screenshots/_meadowcomp.mjs`, `screenshots/meadow/{before,after}-grid.png`). The castle was recognizable only from the approach road (2,10). From the field (60,-30) broadleaf trees hid it. Fixed: BroadTrees keeps 7 m sightline lanes from spawn, the field, the west lawn and (2,-40) to the keep, so the castle now reads clearly from the field. From spawn the terrain hill north of the paddock still hides it (terrain, not trees; left alone since spawn must not move). The west shot's camera ends up inside a slope (probe framing, not a world bug). Sheep: in a ring around the paddock rails next to spawn, sensible. The fountain is in the Oakstead square (VX+2, VZ-18), sensible; the balloon ride sits right in front of it in the square view (fine, a landmark). Paths: the spawn path climbs the hill toward the field; the approach road leads straight to the drawbridge. I didn't audit the full path graph.
- [x] (Done in 45e7096, see the 'Castle from spawn' entry below; ticked in Run 17.) Next: a terrain-safe way to show the keep from spawn (a taller banner tower or a dip in the paddock hill crest); reshoot the west viewpoint with a higher camera; watch plate/switch motion in-game.
- [x] Chest feel, in a real render (`screenshots/_chestfeel.mjs`, `/charlab?who=items&chest=1`, `screenshots/models/chest-open-overhead.png`). The lid hinge and the light beam work. The pose raised EMPTY hands: nothing 3D showed the item, only the dialog box named it. Added `GetItemAloft` (new `world3d/getItemAloft.tsx`, mounted in WorldCanvas and the lab). While `live.getItem` is set, the item is held at the fists (y+1.72), turning slowly: swords blade-up, boomerang, bombs, sling, shield, rupee, the three jewels, a pink gem for heart containers, and a gold gem for anything else. Door swing and fade were already checked in code (see above); I haven't watched them in-game.
- [x] Door fade, live (`screenshots/_doorfeel.mjs`): an entry doorUse ramps sleepFade 0 -> 0.66 as t advances. Headless only reaches about 5 fps, so the run never got to t=0.32 where the swing and sound start. The swing is checked in code only.
- [x] Item 4 leftovers. Fountain in the Oakstead square, sheep ringing the paddock rails (both sensible, no change). Paths (field.ts PATH_RUNS, from reading the code): every main run ends at a destination: village doors -> square; spawn -> the desert road east (DESERT_AT, the 3380 m road); the cow pad west; the tree ladder -> the south trail; the keep road (0,-30) -> drawbridge -> north opening; spawn -> the NE road (540,4560); the west road -> (-2200,-180). No dead-end stubs found. Sightline shots: `screenshots/meadow/{before,after}-grid.png` (the field view now shows the castle).
- [x] Run 11 gates at f04399f: tsc clean; npm test 270/273 (the 3 known og:image failures); qa-paddock-bridge RESULT ok; qa-save-roundtrip RESULT ok; `_sweep.mjs` exit 0, every shot taken, no errors.

## Run 12
- [x] Castle from spawn. `screenshots/_spawnsight.mjs`: the sightline from the spawn camera (eye+3 m) is cut by the hill crest at (10.6,-21.9), h 15.4, which needs a tower top of ~35 m absolute. The old flag tip sat at exactly 35. The crest lies on the spawn-to-keep road, so lowering it risks the paths and pads. I raised the spire instead: the central tower's roof goes from 7.4 to 18 (visual only; the keep's collision box is unchanged) and its banner and pole are x4.2. From spawn a terracotta spire tip and the gold banner now peek over the crest (`screenshots/meadow/r12-spawn.png`; a higher camera shows the whole castle with the slender spire in proportion, `r12hi-spawn.png`).
- [x] Hero animations (`screenshots/_faint.mjs`, `screenshots/anim/r12-anims.png`).
  - BUG, fixed: dying never worked, since the first commit. `sendHomeFromDeath` set passedOut/wakeHome, but nothing advanced wakeT, so at 0 hp the hero just stood there. Now there's a faint: controls are frozen (`freeze` includes passedOut), the faint pose shows for ~0.9 s, then a fade to black; at 1.5 s you're healed to full and warped to the spawn (14,-58) (meadow if you died elsewhere), and the screen fades back in. Probe: hp 0 -> wakes at (14,-58) with full hp, then walking works.
  - New pose branches, eased by the existing root/limb blend, all placed before the idle-sit branch (which otherwise wins once the hero is still):
    - faint: knees give, slumps forward;
    - hurt flinch: lean back, arms flung, while heroFlash > 0.25, about 0.23 s. Too brief for the headless shot to catch, but you get the red flash and the knockback;
    - door push: both palms forward for doorUse "in", t < 0.9;
    - crouch-grab: `live.grabT`, 0.5 s, set by fallen-apple pickups, Finn's tally board and Nora's basket; only when slower than 3 m/s, and it never blocks input.
  - Victory on a jewel claim was already there: the ceremony sets getItem (the hold-aloft pose), and GetItemAloft now shows the jewel over the hero's head.
  - Nothing locks control: the hero walked 1.64 m after a hit, 1.64 m after the grab, and again after waking.
- [x] HUD (`screenshots/_hudshot.mjs` with touch emulation at 1180x820 and 844x390, on foot and mounted; `screenshots/hud/{before,after}-grid.png`).
  - Before: the six-carrot horse stamina meter didn't exist (it was a thin bar). On the phone, Map and Backpack sat on top of the Guard/Song buttons, and the "Hit Q to listen." whisper covered the Sword button (phone and iPad, mounted).
  - Fixed: there's now a six-carrot SVG meter (each carrot fills from the left; spent ones go dim, tired ones brown). On short screens (max-height 500 px) Backpack and Map move into a row beside the hearts panel. On touch the whisper moves to the top centre.
  - After: the probe finds no overlapping or off-screen HUD boxes in any of the four cases. The selected item (Sword) is the yellow button, and the hearts panel keeps its plank style.
  - Follow-up: on touch the whisper still says "Hit Q to listen.", but no touch button runs listen (Q).
- [x] Axes and a knife in flight (`screenshots/_flightshot2.mjs`, `screenshots/models/r12-flight.png`). The probe grants the axes with the store's `hasThrowAxes` + `holding: "axes"` (setting `live.holding` alone gets reverted). In flight, the thrown axe reads clearly: a wooden handle and a steel head turning end over end. The thrown knife reads as a blade with a cross-guard, but at x1.3 it looked like a 0.6 m short sword, so it's now x1 (~0.45 m). Known gap: the projectile can't be pinned mid-air in headless (it hits the ground or a wall between frames), so the shots catch them close to landing.
- [x] Faint/wake edge cases (`screenshots/_faint2.mjs`). In all three cases (the field, swimming in the pond, inside the marsh temple) hearts go 0 -> full, coins, jewels, relics and the sword are unchanged, the hero wakes at (14,-58), and walking works afterwards. BUG, fixed: a temple death woke you at the square (2,-130), because the temple frame used up warpTo before the meadow mounted; it now sets the store's resumeAt, which the meadow spawn honours.
- [x] Victory on a jewel claim: the ceremony's getItem drives the hold-aloft pose, and GetItemAloft shows the jewel overhead (no new code needed). Poses vs control, re-probed: the hero walked 1.64 m after a hit and after a grab, and 0.81 m after waking (headless frame rate).
- [x] Re-shot after the temple-wake fix: HUD (`screenshots/hud/r12b-*.png`, no overlaps or off-screen boxes at 1180x820 or 844x390, on foot or mounted) and the spawn castle shot (`screenshots/meadow/r12b-spawn.png`: the spire and banner over the crest).
- [x] Run 12 gates at 667ef7e: tsc clean; npm test 270/273 (the 3 known og:image failures); qa-paddock-bridge RESULT ok; qa-save-roundtrip RESULT ok; touch probe 12/12 PASS; `_sweep.mjs` exit 0, 48 shots, no errors.

## Run 13
- [x] Touch parity audit. Each keyboard action and its touch path on iPad:
  - Move WASD: the stick.
  - Jump Space: Jump. Crouch (hold Space): hold Jump.
  - Sword V / E: Sword. Spin (hold V): hold Sword.
  - Shield R: Guard. Item slot 1 (sword): Sword. Slot 2 (shield): Guard. Other items: the Backpack.
  - Bomb B: Bomb. Throw Z: Throw (shown while carrying).
  - Z-target L: ▼ Lock. Camera J/T/G: Cam and look-drag.
  - Roll/slide C, Shift: Slide.
  - Talk/use F: Talk/Look (contextual). Dive (hold F swimming): hold Look.
  - Whistle the horse (on keyboard, play Bramble's Call): the Call button, or Bramble's Call on the touch note row.
  - Horse brake X / Ctrl: Brake.
  - Dialogue picks 1/2/3, W/S/arrows, Enter/Space/A: tap the pick buttons.
  - Arrows: the stick.
  - Dev keys (` F2 F4): no touch path, on purpose (dev only).
  - Map: Map. Backpack/pause Esc: Backpack.
  - Flute O: Song.
  - Sheathe H: Sheath.
  - MISSING, now added:
    - Q listen: a contextual **Listen** button above the cluster, shown only under the same rule as the listen whisper (something to hear and you've stood still 0.9 s).
    - **Flute notes** A S D F G H: the whole touch pad was hidden while the flute was up (`hidden={song}`), so touch could only play songs from the backpack. Now a row of six ♪ note buttons sits at the bottom centre, with a gold Song button to put the flute away. Note input is shared with the keyboard (`noteDown`/`noteUp` in input.ts).
  - Dead on keyboard too, left alone: the eatery H menu sets `live.wantMenu`, which nothing reads.
- [x] Key wording on touch: padHint now covers Q (Tap Listen), Hold F to go under (Hold Look), V and B (Sword), R (Guard), and the flute line. It's applied to whispers, banners and dialogue lines (the dialogue only when padUi, keyed on the text string, so typing doesn't restart).
- [x] `_touchprobe.mjs` extended: 20/20 PASS. Listen shows exactly when there's something to hear; it's ≥44 px with no overlaps; tapping it plays the line; no "Hit Q" text on touch; opening the flute shows 6 note buttons ≥44 px with no overlaps; tapping ♪A ♪D gives songBuf "AD". Shot: `screenshots/h-ipad-flute.png`.
- [x] Hurt flinch readable: it has its own `live.hurtT` = 0.35 s, set in `hurtField` on every hit that lands (not blocked or shielded), and stays at full strength until the last 0.1 s. Before, it rode on heroFlash > 0.25, which lasted ~0.23 s. The lean-back direction is checked in a render: an in-game shot (`screenshots/anim/r13-poses.png`, positive vs negative sign) and lab shots (`/charlab?who=hero&hurt=1`, `screenshots/anim/r13-lab.png`).
- [x] Door push renders (`/charlab?who=hero&door=1`, `r13-lab.png`, side + front): both arms forward at chest height, a slight lean in. In-game the entry fade started at t=0, so the push was mostly under the fade; the fade now starts after ~0.19 s (u<0.18 holds the picture), then the same black plateau and room switch. The in-game door shot (`_poseshot.mjs`) didn't work: during doorUse the door camera owns the view, and my warp spot wasn't the real door, so the view showed a roof. That's a probe limitation, not a bug as far as I know.
- [x] iPad page gestures. Already in place: the viewport meta (user-scalable=no, maximum-scale=1), overscroll-behavior none on html/body/#app, and overflow hidden. Added because iOS Safari ignores user-scalable=no:
  - `touch-action: none` and `-webkit-touch-callout: none` on html/body/#app;
  - `pan-y` on the `overflow-*-auto` panels so the backpack and lists still scroll;
  - App.tsx now blocks `gesturestart`/`gesturechange` and multi-touch touchmove outside the canvas and pad buttons.
  - New probe `_gestures.mjs`: 7/7 PASS. It checks the meta, touch-action, overscroll, overflow, a CDP pinch (scale stays 1), drag down/up (no scroll, no reload) and a double tap (no zoom).
  - Caveat: Chrome's emulator honours the meta anyway, so the iOS-only part needs a real iPad check.
- [x] Run 13 final checks at 8d7706f:
  - tsc OK. npm test 270/273 (the 3 known og:image fails).
  - qa-paddock-bridge RESULT ok. qa-save-roundtrip RESULT ok.
  - `_touchprobe` 20/20 with 0 page errors. `_gestures` 7/7.
  - `_sweep` 48 shots, no errors.
  - Shots: `screenshots/h-ipad-listen.png`, `h-ipad-flute.png`, `anim/r13-lab.png` (door push + hurt).
- Next:
  - Check pinch and pull-to-refresh on a real iPad (the emulator honours the meta anyway).
  - Sweep: crater and grave land at the lakeEdge spot (0,16.2). Check whether those warps are stale.
  - The eatery H menu (`wantMenu`) is dead code.
  - An in-game door shot from the real door spot.

## Run 14
- [x] Eatery H menu. The intended feature: at Pell's table, once you've ordered a drink (phase "ready"), H or F opens the menu through the existing "menu" math quiz. A pass sets menuOpen and moves the phase to "order". Nothing ever started that quiz: input set `live.wantMenu` and nothing read it, and F went to a talk. So every dinner stalled at "Ready to order?", promising an interaction that didn't exist.
  - Fixed: OverworldScreen reads wantMenu and starts `startDoorQuiz("eatery","menu")`. F/E at the table in the ready/menu phase now asks for the menu. H works while seated or during a dine.
  - Touch: the pad is hidden during dining, so the Ready panel now has a ≥44 px **Menu** button, with the line "Tap Menu" on touch.
  - Dev hook `__gameTest.store()`.
  - Probe `_eatmenu.mjs`: 6/6 (button, ≥44 px, button → quiz, pass → menu/order, H → quiz, F → quiz). Shots: `screenshots/r14-eatery-ready.png`, `r14-eatery-menu.png`.
- [x] Sweep crater/grave: not a bad warp. Both shots enter their temples (`enter("crater"|"grave")`) and land at the temple entry, which is (0,16.2) in every temple, the same as Blue Lake's. The shots show Cinder Pit and Night Grave at the entry (checked `sw-crater.png`, `sw-grave.png`). The sweep log line now prints the world, so this doesn't look like a misfire again.
- [x] "Looks interactive but isn't" audit (`_interaudit.mjs` plus a code read):
  - All 57 NPCs/signs/stones/notes return non-empty lines and none throw.
  - No temple chest is empty (each has an item or coins).
  - Every HOUSE except the manor opens; the manor is locked with a lockSay knock line.
  - Decorative terrace cottages have no door mesh and no prompt.
  - The waysigns carry their text on the board (no prompt needed).
  - The shed door, doormat and knock in realPlay all work.
  - Fixed: the eatery menu (above).
  - Fixed: wonder banners that promised props nothing spawns ("A chest on the lookout", "A bottle on the shore", "Mail. Someone wrote you", "Dew rupees", balloons, a giant cucco, a rainbow...). Little wonders are now ambience-only lines. Big wonders name the event that actually draws: the King on odd hours, the stars on even ones.
  - Noted dead, not wired: the `host` quiz branch in the store (the host phase advances by button).
- [x] Console hygiene (`_console.mjs`). Loaded the meadow spawn, Oakstead, the castle approach, Blue Lake (water temple), Cinder Pit (crater) and Night Grave. 0 errors, 0 page errors, 0 failed requests, 0 HTTP ≥400. Two warnings, both outside our code:
  - `THREE.Clock: This module has been deprecated`, from @react-three/fiber's store (`new THREE.Clock()`). The latest R3F (9.8.1) still does this, so there's no root fix short of patching node_modules. Left alone and not silenced.
  - `GL Driver Message … GPU stall due to ReadPixels`: a headless SwiftShader artifact. A bare WebGL clear loop with no three.js shows the same message (`_glbare.mjs`). I tried willReadFrequently on the texture canvases; it changed nothing, so I reverted it.
- [x] Run 14 final checks at c553106:
  - tsc OK. npm test 270/273 (the 3 known og:image fails).
  - qa-paddock-bridge RESULT ok. qa-save-roundtrip RESULT ok.
  - `_touchprobe` 20/20 with 0 page errors.
  - `_sweep` 48 shots, no errors. crater and grave now log their world ("crater"/"grave" at (0,16.2)).
  - Also this run: `_eatmenu` 6/6, `_console` clean.
- Next:
  - Delete or wire the unused `host` quiz branch.
  - Check iPad gestures on a real device.
  - Take an in-game door-push shot from the real door spot.
  - Drop the THREE.Clock warning once R3F moves to THREE.Timer.

## Brief 3 gaps (audit 11 Oct, run 15)
Legend: done / partial / missing. "Code read" means not re-probed this run.
| Requirement | Status | Evidence / what's left |
|---|---|---|
| Hero clothes: collar/neckline | done | laced V + cream collar ring (before), fold-over collar flaps (run 15); `screenshots/clothes/after2-close.png` |
| Sleeves | done | set-in sleeve caps over cream undersleeves, bracers; sewn sleeve hem bands (run 15) |
| Defined hem | done | lighter hem band (before), front vent (run 15) |
| Folds | partial | 8 low-poly fold ridges on the skirt (run 15); no folds at elbows/back, nothing cloth-simulated |
| Belt that wraps | done | full band + buckle (before); tail through buckle, keepers/rivets round the back (run 15) |
| Boots with soles | done | dark sole slab, welt, instep strap (run 15); boots are still boxy |
| Mount: correct side, climb, input lock, seated, hands on reins | done | `_mountprobe.mjs` 9/9; always mounts from the left (walks round the rump) |
| Dismount = reverse, no teleport | done | 0.8 s reverse pose, steps off left (right if blocked); `_mountprobe` |
| Horse idle weight shift, ears/head | done | run 15 (code + in-game render via the seated shots; no dedicated idle shot) |
| Horse reacts to threats, neighs | partial | alarm pose + neigh on foe within 9 m / you rushing (run 15); she bolts only from you, not from foes |
| Horse accel/decel | done | `horseSpeedStep`; `_rideprobe` ramp 1.6 -> 12.7 m/s over ~2 s, coast-down |
| Gallop stamina with six carrots | done | burst per carrot, refill, winded at 0 (`_rideprobe`); the HUD meter now moves |
| Enterable interiors: no sky through ceiling, furniture on floor, exits clear | partial | `_housecheck` 21/24 exact floors (10 Oct), door/exit audit (run 14); no ceiling-from-inside camera sweep per house yet |
| Non-enterable buildings clearly not enterable | done | manor locked with knock line; decorative cottages have no door mesh/prompt (run 14) |
| Region transitions: safe spawn, facing, camera not in geometry | partial | `_templereach` exits 4.5 m outside gates, `_dungeonwalk` EXIT 3/3, `_camcol`; facing on every arrival not checked |
| Breakable pots | partial | temple pots in dungeonTraps (persist via smashed) + treehouse deck pot; none in the overworld/houses |
| Cuttable grass | missing | GrassTerrain shader grass can't be cut; only the "cutgrass" coin secret counts swings |
| Signs readable | done | waysign text on the board; signs/notes give a "Read" prompt (run 14) |
| Bombs: readable fuse, limited radius | done | 2.35 s fuse, spark flicker speeds up + swell in the last 0.6 s (run 15), blast hits within 2.8 m; no radius decal on the ground |
| Boomerang returns, never lost through walls | done | run 15: the step is tested before moving, it slides along walls home, caught if stuck 0.5 s or out 6.5 s; not probed against a real wall yet |
| Arrows spawn from the bow | partial | spawn at the hand (`handPos()`) + 0.12 m, not at the bow nock; close enough at game scale |
| Sword hits only in attack windows | partial (code read) | swingU phases drive the swing; `_combatprobe` 3/3. No probe that a foe touching an idle blade takes no damage |
| Bosses: telegraphs, vulnerable windows, stay in arena | partial | `_foestates` (detect hiss/telegraph) for normal foes; boss arenas not audited this run |
| Selected item matches activated item | done | `_itemswitch` 15 rapid taps end on the last pick (holding + shieldUp agree) |
| Inventory counts change | done (code read) | arrows/seeds via spendArrow/spendSeed, bombs via the store; no per-item count probe |

## Run 15 (Brief 3)
- [x] Horse speed + stamina (6e104ed). Found missing: `live.horseStam`/`horseTired`/`horseGallop`/`horseBrake` were never written, so the six-carrot meter sat full forever, "Slide gallop" and "X brake" did nothing, and the horse hit 20 m/s with the hero's 82/s accel (instant start/stop). Now `horseSpeedStep` (WorldCanvas): trot cap 13 m/s reached in ~1.8 s, coast-down ~1.5 s, Slide spends one carrot on a 1.5 s gallop burst to 20 m/s (+0.35 s per feed level), carrots refill one per 2.8 s (faster with feed) when not bursting, all spent = winded (cap 8.5) until 3 are back, brake held pulls her up at 3.4/s.
- [x] Real mount/dismount (WorldCanvas `stepMount`, live `mountPose`/`mountFrom`/`dismountT`, actors ride pose). Before: a 1.55 s pose on the spot, then the horse snapped to the hero; dismount was a 0.32 s slide in a standing pose. Now: walk to her LEFT side (round the rump if you came from the right), turn along her, then the 0.8 s climb (foot in stirrup, swing over, sit); the body crosses to the saddle during the swing and it always ends exactly on her (horse never moves). Dismount is the same pose played backwards over 0.8 s, stepping down on the left (right if blocked). Input locked for both (in `freeze`), only a warp cancels a mount.
  - Bugs found on the way: (1) F in the saddle at the paddock opened Ash's talk quiz instead of dismounting (nearNpc branch won): mounted F now always dismounts, and the Talk prompt hides while mounted. (2) My first lock froze riding (mountT stays 1 while mounted), fixed before any probe passed.
  - `_mountprobe.mjs right` 9/9: mounted, ends on her (no snap), horse still, no >1.6 m jump between samples, left side used, speed 0 throughout while mashing E/Space/W mid-mount, reins tied to hands, dismount animated, ends 1.25 m left of her. Shots: `screenshots/mount/mid-0-right.png`, `dismount-mid-right.png`, `seated-side.png`, `seated-front34.png`, `sheet-r15a.png`.
- [x] Horse idle (actors Horse): hind-hoof weight shift every 3.5-7.5 s (resting knee bends, body sways over the standing leg), ear flicks every 1.5-5 s per ear, ears prick toward you within 4.5 m, graze dips when left alone, alarm (foe within 9 m or you rushing her): head up with a toss, ears pinned, one neigh per 7 s.
- [x] Hero clothing (actors/heroes): fold-over collar flaps either side of the laced V, lighter sewn sleeve hems, 8 skirt fold ridges and a front vent, belt tail tucked through the buckle plus keeper loops/rivets right round, boots with a full dark sole slab, welt line and instep strap. Low-poly (boxes/cones/4-seg tori). Shots: `screenshots/clothes/before-sheet.png`, `after-sheet.png` (front/side/back), `after-close-sheet.png`, `after2-close.png` (torso, boots).
- [x] `_rideprobe.mjs` 8/8 (waits on game time `live.playT`): ramp 1.6 -> 12.7 m/s over ~2 s, trot cap 13.0, a tap spends one carrot (1.0 -> 0.833) and bursts to 19.9, chained taps empty the meter -> winded (cap 8.5), coasts down after release, refills to 1.0. Found on the way: the boot save carries horseFeed > 2, which made bursts 2.7 s long; feed is capped at 2 in the burst math (the shop already stops at 2).
- [x] Horse whisper secret (secrets.tsx) checked `consumeTalk()` before `!smashed`, so standing still beside her ate every F press forever, even after it paid. It now checks smashed first: the first press can still pay the secret once.
- [x] `_mountprobe.mjs left` 9/9 (start 1.1 m off; at 1.4 m Ash sometimes stands nearer than the horse and the "nearer one wins" rule rightly opens his talk). `_mountprobe right` 9/9 earlier.
- [x] Run 15 final checks (on 08c9028 plus the whisper fix): tsc OK. npm test 270/273 (the 3 known og:image fails: #108, #115, #116). qa-paddock-bridge RESULT ok. qa-save-roundtrip RESULT ok. `_sweep` GFX=low: 48 shots, exit 0, no errors (shots not reviewed by eye). `_rideprobe` 8/8.
- Next: bosses (telegraphs, vulnerable windows, arena bounds); cuttable grass; a ceiling check from the camera inside every house; arrival facing on every region transition; a boomerang-vs-wall probe; a probe that an idle sword deals no damage; the horse bolting from foes as well as from you; arrows leaving from the bow nock.

## Run 16
- [x] Boss audit (warden/remainder/leftover share one brain in WorldCanvas FieldFoe). Before:
  - the telegraph was a 0.37 s hop;
  - no vulnerable window: every swing landed, so it was a damage race;
  - no arena: it chased through door gaps anywhere within 16.4 m and stood wherever you left it;
  - standing closer than 1.18 m froze its whole AI (lunge timer stopped);
  - on defeat you got only the generic "falls" hint, and its shots stayed in the air.
  Now:
  - a 0.67 s telegraph (rear up, thud, sparks at its feet);
  - after each lunge it's winded for 1.15 s (0.8 s in phase 2), crouched and still, and that's the window. Outside it, frontal sword hits glance off (block sound, spark, a one-time hint). Spin/jump attacks and hits from behind still land;
  - an 8.5 m arena leash from its spawn, and it walks home when you leave;
  - it keeps its cycle at close range;
  - defeat shows a banner, clears the boss bar and removes its shots.
  - Probe `_bossprobe.mjs cavern`: stays in arena (max 8.5 m), 18 of 45 frontal swings landed (windows only), guard hint shown, walks home (first run, boss alive).
- [x] `_bossprobe` rerun after the close-range fix: 0 fails, including the kill path (banner shown, boss bar cleared).
- [x] Cuttable long grass (new `longGrass.tsx`, mounted in meadowArt). There are 139 tall tufts in 8 patches across the meadow, kept off the spawn, ponds, paths/floors (via the grass mask) and Oakstead's yards. They use one InstancedMesh plus a 64-instance pool of clippings.
  - A slash or spin clips every tuft in reach: a burst of clippings, then stubble for half the regrow time, then the tuft grows back by 45 s.
  - One tuft in eight (fixed by position) gives a coin.
  - Matrices only refresh while something is regrowing (4×/s) or on a cut.
  - The old `cutgrass` coin secret (secrets.tsx CutGrass) is untouched.
  - Probe `_grassprobe.mjs` 5/5. Shots: `screenshots/grass/r16-before.png`, `r16-burst.png`, `r16-after.png`, `r16-sheet.png`. The clippings didn't show in the headless shot (too brief).
- [x] Interiors audit (`_interiors.mjs`, 22 enterable meadow houses, entered through the real doorUse). For each house:
  - ceiling: a 5×5 grid of upward rays at head height plus one from the camera, all must hit a mesh;
  - furniture: low meshes (bottom between floor+0.03 and floor+0.6) must rest on the floor or on a supporting mesh (legs/pot) within 0.09 m;
  - exit: a straight walk from the arrival spot to the door, with interior and furniture collision, must get within 0.7 m.
  - First pass, 20 fails, all probe artifacts after inspection:
    - chair seats, tabletops, the bed frame and benches stand on legs too thin for a single centre ray;
    - the mill is round, so the grid corners sat outside it;
    - the jail exit is shut by the cell door by design.
  - With leg/support detection, a circular grid for the mill and the jail excluded: 0 fails on oak5/mill/inn/eatery. Every house passed ceiling and exit on the first pass. No game change needed. Shots: `screenshots/interiors/r16-*.png`, `r16-sheet.png`.
  - Caveat: the support rule is loose (any mesh rising from below to within 0.09 m counts).
- [x] Run 16 transitions: on every world arrival the camera snaps behind the hero (orbit/camLookY reset; it used to face back at the door), grove/ridge exits land at their own secret mouths instead of Sun Hollow's.
- [x] Run 16 arrows leave from the drawn bow's grip (`live.bowAt`, written by the hero rig each drawn frame; hand point is the fallback).
- [x] Run 16 horse bolts away from any foe within 6 m; her threat sense now reads `live.foeTrack` (`live.foes` was never written, so the Run 15 alarm only fired on rushing). foeTrack is cleared on warps.
- [x] Run 16 probe `screenshots/_gearprobe.mjs`: idle sword against a foe = no damage, real swing hits; bomb/bow/sling selected = that item fires and its count drops by one; arrow grip tracked; boomerang 5 throws in cavern corridors all return (one cut short by a wall at 6.2 m). 0 fails.

## Brief 4 gaps (Run 17 audit, code read 12 Oct)
Legend: covered / gap / unverified. Order = brief priority.
| Item | State | Evidence |
|---|---|---|
| Castle wall openings as controlled transitions | partial | The keep gate is a walk-through arch (banner latch `watchCastleGate`, blocker `collideCastleGate` while the bridge is up). `live.gateCross` (fade out/hold/in walker in WorldCanvas) exists but nothing ever sets it: dead code. Backside/arrival not probed. |
| Drawbridge collision matches raised/lowered | covered (code) | `onDrawbridge` false below down 0.62, so no invisible deck; gate blocker until 0.72. Needs a probe. |
| Oakstead: no purposeless stairs, every raised house has a path, no fake doors | unverified | _housecheck 21/24 and interiors audit (22 doors work); stairs and sealed-looking doors not audited. |
| Footprint trails to a real destination, on terrain, jumpable, never trap | gap | `footprints.tsx` is only boot prints (`BootPrints`, decals sampled onto the ground). No large creature tracks, no destination. |
| Children not mini adults; shopkeeper/farmer/guard placed by role | unverified | Kids = adult rig scaled 0.78 with the head scaled 1.12 (actors.tsx). The gate guard stands by the keep door; the shop and farm posts weren't checked. |
| Dialogue boxes fit on an iPad | gap | `.dialog-box` has no max-height/overflow; on touch it sits 10.5rem up, so long text with picks can run off the top. |
| Puzzle state persists across leaving a room | gap | `makeRuntime(worldId)` on every spawn: blocks, switches, key and unlocked door reset when you leave a dungeon and return. |
| Saves: missing/outdated data safe; stuck recovery | partial | loadSlot defaults every field; placeIsSafe/horseSpotIsSafe. But a non-empty slot without `data` crashes loadSlot, and a corrupt file reads as blank and then gets overwritten. "Unstick" exists only in the DevPanel. |
| Time skip and childhood NPCs preserved | covered (code) | years.tsx is still mounted (kidScale grown/young). Not touched this run. |
| World acknowledges finished dungeons | partial | Some lines read gems/cleared/defeated (dialogue.ts 456, 1264). No world-space change found. |
| Keep visible from spawn (line 109) | gap | Still open. |

## Run 17
- [x] Keep gate + drawbridge probe `screenshots/_keepgate.mjs`: ALL PASS. By day you walk in through the gate to the yard (stops at the bazaar front, z 86.3) and back out, staying on the ground. At night the raised bridge has no invisible deck (you drop into the moat and swim) and the gate stops you at z 77.3. Shots: `screenshots/castle/r17-gate-in.png`, `r17-gate-night.png`. The "The Keep" banner (watchCastleGate) never showed in the probe: not investigated. `live.gateCross` (a fade transition) is still dead code; the gate stays a walk-through arch.
- [x] Puzzle state persists: `resumeRuntime(world)` keeps blocks/switches/keys/doors per world for the session (cleared on file load). `_brief4.mjs`: cavern switch, key and a moved block survive leaving to the meadow and coming back; the HUD key flag is still set.
- [x] Saves: a non-array file or a slot without data reads as empty (no loadSlot crash); an unreadable file is copied to `<key>-damaged` once before autosave can overwrite it. No browser probe for the corrupt path; qa-save-roundtrip covers the normal path.
- [x] Recovery: "Stuck? Return to a safe spot" in the backpack warps to the current world's entrance. `_brief4.mjs` PASS (lands at (2,-130) unpaused). Shot: `screenshots/hud/r17-stuck-pack.png`. (The first try put it in AskClue, which is never rendered; reverted.)
- [x] Dialogue on iPad: the touch rule (bottom 10.5rem) sat before the base `.dialog-box` rule and always lost the cascade. It's moved after, and the box is capped to the viewport and scrolls inside. `_brief4.mjs`: long line + 3 picks fit at 1180x820, 1024x768 and 820x1180 (`screenshots/hud/r17-dialog-*.png`). Tested on injected markup, not a live NPC talk.
- [x] Keep from spawn: already done in 45e7096 (spire + banner); line 109 ticked.
- [x] Creature tracks (`ClawTrail` in footprints.tsx, mounted in Clues): 0.8 m three-toed prints, 1.6 m stride, wavy, about 28 m from the edge of Oakstead to the grotto rock nearest spawn (70,-108). They're flat decals, so no collision: you can't get trapped at an edge, and jumping into or across them is just ground. Prints over water are skipped. `_clawtrail.mjs` ALL PASS (ends at a real grotto rock, no water, ran and jumped across 8 m). Shots: `screenshots/grass/r17-claw-trail.png`, `r17-claw-trail-along.png`. These are decals, not real depressions; no hidden creature is added.
- [x] (Closed in Run 18, see below.) Still open from Brief 4: an audit of Oakstead stairs and fake doors; kid proportions (adult rig x0.78, head x1.12) and where the shop/farm NPCs stand; world-space acknowledgement of finished dungeons; gateCross fade transition (dead code); time skip and childhood NPCs (code read only, untouched).

## Run 18
- [x] Keep gate crossing: stepping into the gate mouth on foot (bridge down) is now a `gateCross` fade (out, walk through, in), landing clear of the mouth. A latch (until you leave the mouth) plus a 2 s cooldown means no double trigger; riders still pass straight through. Why the "The Keep" banner never showed: it did show, but the HUD clears `live.banner` the frame it reads it, so the old probe sampled an empty string. `_keepgate.mjs` now checks the DOM: inward and outward crossings each fire exactly once, the fade reaches 1, and the banner appears once. The night half (raised bridge) was not re-run; that code path didn't change.
- [x] Oakstead door audit (`_doorpaths.mjs`, 19 houses; walk at each door until the Enter prompt). All pass after these fixes:
  - The palisade rings ran through houses, and their ±1.05 m collision band blocked oak4's and Ash's doors. The rings now stop wherever they cross a house or its door apron.
  - The farm-yard fence gate sat 2.5 m east of the farmhouse door; it's now lined up.
  - Villagers whose errand spot was "home" (a house centre) parked against the front wall in the doorway (Pell at the eatery). Errand spots inside a house or on a doorstep now move beside the door.
  - Ash's hall faces the back of the shop across a 2 m lane: reachable along the lane (the probe approaches from the west). Not moved.
  - The eatery has a tree trunk 6.5 m out on its door axis; the probe starts 4 m out.
  - Fake door: the field windmill had a door with no interior; it's now boarded shut with crossed planks. Other unenterable doors in Oakstead: none found (KnockDoors and the painted door are deliberate secrets). The Oakstead stairs warp you down to the field (purposeful). No raised house lacked a path (every door rise is under 1 m).
  - Shots: `screenshots/oakstead/r18-door-*.png`.
- [x] Kids: a real child build in `Humanoid`. Legs are 84% (relative) with the body dropped to match, the frame is narrower (0.72 wide, 0.84 tall) and the head is 1.05 (was 1.12) on a smaller body. Before/after: `screenshots/npcs/r18-kids-before-{wide,front}.png`, `r18-kids-after-{wide,front}.png`.
- [x] Role spots: farmer Bramble stood inside the farmhouse walls; he's now at the south edge of his crop rows (`r18-farmer-before.png`, `r18-farmer-after.png`, probe `_rolespots.mjs`). His facing seems to be driven elsewhere (changing `facing` had no visible effect). Shopkeeper Bess is an indoor NPC behind the shop counter (fits). The gate guard is at the keep door.
- [x] Finished dungeons: three stone beacons around the Oakstead fountain, one per jewel temple. Each burns, with the temple's colour banner, once that world is cleared. `_beacons.mjs`: 0 -> 2 -> 3 lit; shots `screenshots/oakstead/r18-beacons-{none,two,all}.png`.
- [x] Claw trail creature: a moss-backed burrower curled by the grotto rock reads as a mossy mound. Within 5 m it wakes ("Something was sleeping here."), drops 10 coins and squeezes under the rock, once per file (quest `clawBeast`). `_clawtrail.mjs` ALL PASS; shots `screenshots/grass/r18-beast-asleep.png` (the awake shot catches it already gone).
- [x] Damaged-save browser probe `scripts/qa-save-damaged.mjs`: garbage text, a non-array, a slot without data and an old build all boot, load slot 1 without throwing and fill defaults; the old build keeps its name and coins; garbage is copied to `-damaged`. RESULT ok.

## Run 19
- [x] Shallow-water walking (`waterFx.tsx`): ONE instanced quad pool (520: pin speckles, arcing droplets, foam streaks, bubbles) and ONE instanced ring pool (72 irregular wobbling rings), with fixed typed arrays, swap-remove, no per-frame allocation. Each heel strike (the same `footPhase` π/2+kπ crossings that drive footsteps) throws 14–36 speckles over a 0.5–1.2 m field, toe and heel droplet sprays (they swap when backpedalling), and 2–3 overlapping rings. Every other landing droplet makes a mini-ripple. Running scales count, power and spread and leaves a churned foam wake. `live.waterStir` builds with motion and settles over ~3 s. The old 4-puff + single-ring footstep splash is replaced. Probe `_wadeprobe.mjs` ALL PASS (creek at 89,-80). Shots `screenshots/water/r19-wade-{walk,walk2,settle}.png`. Note: in swiftshader each frame advances the foot phase ~10 rad, so the probe sees one plant per frame (47 in 23 m); on device it is one per stride. Creek/river water level is estimated as feet + 0.34 m; the main pond uses its real plane.
- [x] Swimming: a front crawl replaces the sculling pose and blends with treading by speed. Arms stroke alternately (pull 60% of the cycle, then a high-elbow recovery), the body rolls ±0.4 about the spine toward the pulling arm, flutter kicks run at 3 per stroke, the body gently rises and falls, and the head turns to breathe every other stroke (`live.swimBreath`). The body goes flatter and higher as speed builds. The dive breaststroke is unchanged. FX are keyed to `live.swimPhase`: each hand entry throws spray, speckles, a ring and bubbles. Kicks throw white water and bubbles. A V wake spawns from the shoulders along the real path (so it curves on turns), grows with speed, stops when you stop and settles. Diving trails bubbles. Wading↔swimming uses the existing 0.26 s joint blend plus the speed blend. Swimming used to run at full sprint (16.5 m/s); it is now 0.42× (~4–7 m/s). `_swimprobe.mjs -101.6 -176` ALL PASS (moved 5.5 m forward in one pulse, 11 alternating entries, breath seen). Shots `screenshots/water/r19-swim-{tread,crawl1,crawl2,breath,stop}.png`. The chase camera sits low behind, so the arm cycle mostly reads as head, shoulder and splash; no side-view shot.
- [x] Hero face (`heroFace.ts`):
  - Blinks are varied: 1.5–6 s skewed short, with a quick double blink one time in five.
  - Eyes pick the nearest NPC, sheep, hen, loose pickup or the horse in front (≤5–8 m; pickups weighted). They hold it 0.5–1.6 s with a fast saccade between targets, and make idle glances when nothing is near. Iris, pupil and catch-light slide together and lift off the curved skull a hair. The head follows the eyes, slower (up to 0.7 rad).
  - Expressions: surprise ("o", raised brows) on a swim entry or the odd big running splash; a grin on a coin gain or pickup. The face is calm while swimming and the mouth opens on the breath.
  - `_faceprobe.mjs` ALL PASS (2 runs; one earlier run had a flaky fail). Close-ups `screenshots/npcs/r19-face-{glance,surprise,smile,neutral}.png` and sheet `r19-face-sheet2.png`, rendered from a throwaway camera via the dev `__gl`/`__scene` hooks.
  - Note: actor animation steps on raw frame dt (actors.tsx useFrame) while playT is clamped to 0.05 s, so in swiftshader blinks look ~6× too frequent in game-seconds. Real-time spacing is as coded; not timed on a device.
- [x] Secondary motion (hero):
  - The tunic is split at the belt into a bodice and a swinging skirt (lathe, hem band, folds, vent), overlapping under the belt so no seam shows.
  - The hair hangs on a pivot at the head centre, so lag slides it over the skull instead of through it.
  - Under-damped springs: a speed change kicks the skirt and hair the opposite way (a stop throws them forward), the skirt trails with speed, swings out and twists on turns (speed × yaw rate), and flares and bounces on landings after more than 0.15 s of air. Everything settles in about 1 s.
  - Off while swimming, riding or climbing. Helpers are hoisted, so nothing is allocated per frame.
  - `_secprobe.mjs` ALL PASS (stop 0.10, turn 0.24, land 0.06, all settle to 0). Shots `screenshots/npcs/r19-sec-{rest,stop,turn,land}.png`.
  - Note: the stop peak varies 0.04–0.10 between runs because of slow-renderer sampling.
- [x] Ambient life (`ambientLife.tsx`): one 96-slot instanced quad pool with fixed arrays and swap-remove.
  - Leaves: `LushForest`/`VolTree` register their leafy trees; a leaf leaves a canopy within 26 m every ~0.7 s (max 22 alive). It flutters and tumbles down, lies 2.5 s, then fades.
  - Dust motes: up to 26 warm specks around the hero in daylight, twinkling; they go out at dusk.
  - Dawn mist: 5:00–8:30, soft low puffs drift over water within 24 m (max 18).
  - Everything clears indoors and in dungeons.
  - `_ambientprobe.mjs` ALL PASS (motes 26 by day / 0 at night, leaves 13 in the creek woods, dawn mist 4–8, none at midday).
  - Shots: `screenshots/grass/r19-ambient-{day,leaves}.png`, `screenshots/water/r19-dawn-mist.png`.
  - UNVERIFIED VISUALLY: in the shots, the leaves (~0.15 m) are too small at chase distance and the mist (alpha 0.3) doesn't read; counts are confirmed only by the probe. The Oakstead square has no leafy tree within 26 m, so no leaves fall there.

## Run 20 (complete-game finishing brief)
- [x] Production build: `npm run build` passes clean on cae9a29 (only the usual chunk-size warning). No fix needed.
- [x] Pull-back to (99,-169): found with `screenshots/_r20collide.mjs` (calls every exported `collide*` through the dev module graph). It's `collideRidge` (ridgeData.ts): the Heartland mountain ring (ellipse 248×188 around (0,-8)) is the world wall, and any spot outside it, set directly or warped, snaps to the ring's inner foot. It's an intended region lock ("The rock is the wall. Openings are the only ways through"). The wild pond (268,-448, r 515 from the ring centre), Echo Glade, Pale Stones, Greenreach and Hidden Valley are legacy sites outside the ring; their charts can't be earned, so their marks never show. Fixes to make the boundary visible and natural: (1) every opening's 20 m pocket used to end in an invisible line on open grass; it now ends in a rockfall (`Rockfall` in ridges.tsx, 9 + 5 boulders per gate along the exact collision radius). (2) The vale map always drew a road and a blob to the wild pond and a blob at Echo Glade; they now draw only once those charts are known. `_r20pocket.mjs` ALL PASS (south/east/north: walking out stops 0.1-0.3 m from the pocket end). Shots `screenshots/region/r20-pocket-{south,east,north}.png`. Reed's line about the wild pond is left as story flavour.
- [x] Wading pace (WorldCanvas `wadeDrag`, input `isWadePush`, live `wadePush`). Why Shift "barely" helped: on foot Shift did nothing at all (`isSprintHeld` was never read; W is always a full run). The small walk/run gap in `_r19water` was its circling path drifting in and out of the shelf. Water drag is intended, so it's now deliberate: a steady wade is 0.46× a dry run (7.6 m/s, lake 0.62×). Pushing through (Shift, or a touch stick pushed to its rim for iPad) is 0.74× (12.4 m/s, lake 0.86×). Each stride surges ±12% on the foot phase. The first wade shows a one-time banner, "The water drags at your legs. Push hard to wade through." Found on the way: `live.hint` is never drawn (OverworldScreen clears it every tick and nothing renders it), so the many `live.hint = ...` lines across the game are silent; not changed this run. `_r20wade.mjs` ALL PASS (wade/dry 0.46, push/wade 1.63, push < dry, surge visible, banner shown). Shots `screenshots/water/r20-dry.png`, `r20-wade-hint.png`.
- [x] Audit of planned but unfinished systems (grep: haunt, seeds/sprout, music/song puzzles, bosses, TODO/FIXME, unused screens and flags):
  - Haunted house: only a "haunt" region card in greatRegions.tsx (a "quiet street" vignette), no house. Not built.
  - Seeds/growing: built (years.tsx garden: plant with seeds, grows after the time skip).
  - Songs: song gates exist (`nearSongGate`).
  - Bosses: done in Run 16.
  - No TODO/FIXME in src/game.
  - `isSprintHeld` was unused (now read for wading).
  - Biggest half-built system: the hint channel. 474 `live.hint = ...` writes (tutorial lines like "Hit the dummies. V slashes. Hold V to spin.", the boss guard hint, horse, zip line, quests) were cleared by OverworldScreen every tick and drawn nowhere since the first commit.
- [x] Hints reach the screen (OverworldScreen): `live.hint` now goes to the existing whisper slot (bottom-right on desktop, top-centre on iPad, padHint wording). One at a time, the same line at most once per 30 s (per-frame writers like the zip line show once), never over a heart/listen whisper or while a dialogue box is open, 2.6-6 s by length. `_r20hint.mjs` ALL PASS at 1180x820 (shown inside the viewport, clears, not repeated, per-frame spam shows once). No shot: in swiftshader the screenshot lands after the whisper has gone (the DOM box is checked instead). Not every one of the 474 lines has been read for tone or relevance; some old lines may now surface for the first time.
- [x] HUD item-button cluster (new `components/ItemCluster.tsx`, mounted under the hearts panel in OverworldScreen). Gaps before: equipment, the selected item and its count, and keys were loose text labels (desktop only, and only with the HUD expanded); there were no coloured buttons. Now there's an OoT-style row:
  - green B: the blade (sword/axe);
  - blue A: the action, a horse while riding, and a heart with hp/max when health is at or below 25%;
  - three yellow C buttons: the selected item with its count, shield, flute (dimmed when you don't have them).
  - A 🥕 n/6 chip joins while riding (the six-carrot meter stays too), and a 🗝️ ×n badge is always shown in a temple, elsewhere only when you hold a key.
  - Hearts stay in the panel directly above. Desktop key letters (V/R/O) only.
  - The duplicate text labels (Key ×, V · Sword, R · Shield, Arrows/Seeds/Bombs n/m, O · Flute) are removed.
  - Display only, not tappable (iPad actions stay on the TouchPad).
  - `_r20cluster.mjs` ALL PASS at 1180x820 desktop, iPad landscape, iPad portrait 820x1180 and phone 844x390: on screen, overlaps no button, B/A/3 C, bow shows 17, carrots 3/6 while riding, keys ×2 in cavern. Shots `screenshots/hud/r20-cluster-{desk,ipad,ipadp,phone,ride,dungeon}.png`.
- [x] Progression order (code read):
  - Jewels and temple relics (Water Suit/Heat Suit/Lantern) are granted only in `onGate`, at the temple's end, and gems only there or in `clearWorld`.
  - Temple chest items: only Sun Hollow (cavern) has one, the sling (`csling`), plus a compass and hearts. Two overworld secrets also handed out the sling with no order check: the root hollow in finds.tsx and the sling nook in nooks.tsx. That meant Sun Hollow's prize could arrive before Sun Hollow.
  - Now `outsideMayGrant` (relics.ts, `TEMPLE_ITEM = { sling: "cavern" }`) lets those secrets give the sling only once Sun Hollow is cleared. That's a safety net if its chest was missed. Before that they pay their coins (20 / 40) with a line pointing at Sun Hollow.
  - Unit test added to scripts/relics.test.mjs (4/4).
  - The compass in the unreachable `LAND_CHESTS` (lands.ts, outside the ring) can't be reached, so it can't leak.
- [x] Temple exits after completion (`_r20exits.mjs`, all 13 temples marked cleared: cavern, marsh, grove, crater, lake, grave, waste, echo, ridge, spire, fen, hollow, vault). For each: F at the gate goes to the meadow, the hero can walk away there, and no "Leave" prompt is left behind. ALL PASS (the first 11 ran in one go, then marsh/fen/hollow/vault in a second run).
  - Bug fixed: `live.nearDungeonExit` was only ever written inside temples, so after walking out it stayed true in the meadow. The "Leave · F" prompt stayed on screen and the next F anywhere warped you back to the temple mouth. It's now cleared outside temples.
  - Most temples (all but marsh, crater, grove and ridge) come out at Sun Hollow's mouth (22.6, 13), by design.
  - The finishing-gate path (`onGate` -> `clearWorld`) goes to the hub screen; "Open the vale" then puts you at the default spawn (resumeAt is cleared). It works, but it isn't a walk-out. Not changed.
  - Shots `screenshots/dungeons/r20-exit-*.png`.

## Brief 5 gaps (Run 21 audit, code read 14 Oct)
Legend: covered / partial / gap. Only items this brief adds beyond Briefs 3-4.
| Item | State | Evidence |
|---|---|---|
| §4 Distinct NPC silhouettes | partial | `HumanLook` has build/kit/hat/beard/stoop/props, but only 8 of ~42 dialogue looks set a `build`; the rest shared one body. Faces: eyes/glance/blink vary (Run 19), facial structure (jaw/nose) does not. |
| §4 NPCs move at different speeds | gap | Errand pace was 3 fixed values (kid / elder / everyone else 1.85). |
| §4 Idle timing desynced | covered (code) | Blink 1.5-6 s random per actor; errand jitter is per id. |
| §4 Guard holds post, reacts to player | partial | Gate guard is `stay`; no watching of the hero. |
| §15 Themes per place, original | partial | score.ts: 12 themes built from one original motif (no borrowed melodies). Night shared the field theme; no sad/story theme. |
| §15 Secret cue without replacing the bed | covered | `secretFound` -> `sfx.secretFound` sting, bed keeps playing. |
| §16 Silent storytelling | partial | Cracked wall by the keep told you the answer in text ("A bang would open it."). Other listen lines not audited. |
| §11 Math gameplay intact | covered | math-answers/math-world tests; no math code touched in Run 21. |

## Run 21 (Brief 5)
- [x] NPC bodies and pace (new `world3d/npcBody.ts`, used by `N64Person`): a villager whose look sets no build gets a stable one from its id (tall/stocky/slim/heavy/plain), a small posture lean, and a walking pace 0.84-1.16× (heavy slower, slim quicker). Looks that name a build or stoop keep it; kids unchanged. Unit test `scripts/npc-body.test.mjs` (≥4 builds across 20 ids, pace spread > 0.15). Not yet eyeballed in a screenshot.
- [x] Night theme (score.ts `night`, original): the Numeria motif at half speed in D dorian on solo piano, slow pad, one low harp note a bar, 64 bpm. Night used to replay the field song. Dusk crossfades over 2.6 s with the existing hysteresis (0.55 in / 0.45 out) and dwell; riding after dark now also asks for night, so mounting doesn't swap songs. score.test updated (night maps to night, gentle fade), score + music-dwell 6/6 pass. Not listened to by a person; only the unit sanity checks (range, sorted, bpm).
- [x] Silent storytelling, cracked wall by the keep (peoplePlay `CrackWall`): it no longer says "A bang would open it." Within 5 m air whistles through the crack every 5.5-8.5 s (`sfx.wind`) and a dust puff drifts out of it; only after 6 s standing at it does a hint-free line appear ("Cold air seeps through the crack."). Opening it plays the existing secret sting and sparks without a "something was behind it" line. Same wording still in hushPlay 159, questPlay 119, icePlay 120 (not changed). tsc only; no probe or shot of the dust.
- [x] Guards watch the hero (actors `N64Person`): an NPC in the guard kit who is standing still (not walking, sitting or talking) turns to follow the hero within 9 m, through the existing capped turn (5.5 rad/s). Applies to Hal and the castle-yard guards. tsc only; not probed.
- [x] Run 21 suite: tsc clean; node tests 272 pass / 3 fail (the known og:image #108/#115/#116); qa-paddock-bridge, qa-save-roundtrip, qa-save-damaged RESULT ok; `npm run build` ok; _mountprobe 9/9, _rideprobe 8/8, `GFX=low _sweep` ran to the end with no page errors (village shots `screenshots/overhaul/sw-npcs.png`, `sw-npcs2.png`).

## Brief 6 gaps (Run 22 audit, code read 14 Oct)
Legend: covered / partial / gap. Items done in Runs 1-21 were verified in code, not redone.
| Item | State | Evidence |
|---|---|---|
| §2 Hero face/nose/hair/clothes | covered | `HeroHead` nose "hero", `StoryHair` swept; no freckle code anywhere in src. |
| §2 Horse saddle pommel/cantle, reins, stirrups | covered | actors.tsx horse: raised front/back saddle boards, stirrups, girth; mount/dismount probes pass. |
| §2 Hoof sounds, rare neighs, carrot meter | covered | `sfx.hoof/neigh/snort`; carrot meter in HUD (Run 18). |
| §3 Oakstead roofs/chimneys/flower boxes | covered | house.tsx `Hut`: chimney flag, sill boxes with flowers under both windows, `CottageTrim`. |
| §3 Drawbridge chains/hinges, moat | covered | moat.tsx (hinge + chains). |
| §4 NPC faces distinct (from Brief 5) | gap -> fixed | Every villager skull shared proportions and a round nose; only eyes varied. |
| §6 Distinct SFX chest/door/switch/pickup/damage/defeat/secret | covered | audio.ts `chest/chestRare/open/doorSlam/switch/plate/get/pick/ouch/foeDown/secretFound`. |
| §6 Footsteps stop when stationary | covered (code) | WorldCanvas steps follow distance actually covered. |
| §6 Sad/story theme | gap | score.ts has 13 themes, none sad; wiring a bed needs OverworldScreen.tsx, which has another agent's uncommitted edits, so left open. |
| §6 Original music only | covered | score.ts themes all built from the original Numeria motif. |
| §16 Answer-giving "A bang would..." lines | gap -> fixed | hushPlay 159, questPlay 119, icePlay 120. |
| §4/§8 Lighting, fog, bloom, z-fighting, popping | unverified | Not re-audited this run beyond the sweep's page-error check. |

## Run 22 (Brief 6)
- [x] Silent storytelling: hush cracked boards, keep wall and ice-hill rock now describe what you sense ("Something hollow rings below.", "Cold air seeps through...", "Wind hums behind it.") instead of "A bang would open it." No "bang would" left in src. tsc only.
- [x] NPC faces (`npcFace` in npcBody.ts, used by `HeroHead` for NPCs): stable per-id skull proportions (broad / long / deep / round, within ±5% so hair still fits) and nose kind (round / pointy / line). A look's own nose wins. Unit test added (npc-body 2/2).
- [x] Run 22 suite: tsc clean; node tests 273 pass / 3 fail (known og:image #108/#115/#116); qa-paddock-bridge, qa-save-roundtrip, qa-save-damaged RESULT ok; `npm run build` ok; _mountprobe 9/9, _rideprobe 8/8, `GFX=low _sweep` ran to the end, no page errors (`screenshots/overhaul/sw-npcs.png` renders villagers fine; faces too small in that shot to judge the new noses, so the face variety is unverified by eye).

## Run 23 (Brief 6)
- [x] Villager face close-ups (`screenshots/_r23faces.mjs`, 7 Oakstead NPCs at 1 m): head shapes read fine and hair still fits, but every NPC nose was a dark speck (the cone pointed up-and-out, seen end-on). face.tsx `LushSkull` now draws round = soft flat-shaded button, pointy = cone tipped forward-down, line = narrow bridge; NPC root groups are named `npc-<id>` so probes can find them. Re-shot: noses read as noses (`screenshots/run23/faces-sheet2.png`). Fern's scroll covering her mouth is her reading pose, left.
- [x] Keep cracked wall was never in the game: `peoplePlay.tsx` (and `hushPlay`, `icePlay`, `realPlay`, `chainPlay`) are not mounted anywhere, so Run 21's dust/wind never ran. Mounted only `CrackWall` from `HiddenSecrets` (meadow) and moved it from KEEP_Z-18 (buried in the gate jamb) to the keep's front face beside the potion stall (10.6, KEEP_Z-8.55), crack toward the yard, stone-coloured patch with a two-segment crack, puff opacity 0.55. `sfx.wind` now counts in dev. Probe `_r23b6.mjs` (high): puff visible 20/60 samples, wind fires; `screenshots/run23/crackwall-pair.png`. Note: `HiddenSecrets` is skipped at gfx low/mid, so the wall (and every overworld secret) is absent there; left as is.
- [x] Browser probe `screenshots/_r23b6.mjs` (GFX=low): keep-gate guard faces the hero from 4 sides within 9 m (err ≤ 0.06 rad); now also turns back to his post (facing π) once the hero is 16 m off, where he used to keep staring. Night music: field bed by day, `night`/`night` after dusk, back to field at morning (ctx running). On gfx high the guard lags (swiftshader ~2 fps with the 0.07 s turn clamp), not a game bug. No page errors.
- [x] Lighting pass probe `screenshots/_r23light.mjs` (+ `_r23stats.py` luminance): meadow day/dusk, Oakstead day/night, castle+moat, Green Forest, Sun Hollow, Blue Lake, Cinder Pit, Night Grave at gfx high. No clipped highlights (0% ≥250) anywhere, no heavy fog or bloom outdoors, 0 page/console errors. Green Forest was a flat green void (grass-colour floor with no texture, green walls, the cave's brown fog): now mossy flagstones (#7a8a5a), bark-stone walls and its own gold-green light and deep green haze (fog 12-56). Mean luma 24 -> 43, `screenshots/run23/light-grove.png`.
- [x] Run 23 suite: tsc clean; node tests 273 pass / 3 fail (known og:image #108/#115/#116); qa-paddock-bridge, qa-save-roundtrip, qa-save-damaged RESULT ok; `npm run build` ok; _mountprobe 9/9, _rideprobe 8/8, `GFX=low _sweep` 48 shots, exit 0, no page errors. Still open: Sun Hollow / Cinder Pit / Night Grave are ~45% near-black (by design, unchanged); floating props and z-fighting only checked by eye in the probe shots; the unmounted peoplePlay/hushPlay/icePlay/realPlay/chainPlay and the gfx-low skip of HiddenSecrets need a decision.
- [x] Overworld secrets on every gfx setting: `HiddenSecrets` was skipped whenever `live.quality !== "high"` (WorldCanvas.tsx), so at low (which is also what mid/iPad/unknown GPUs resolve to; only high/low exist) the keep crack wall and every overworld secret were gone. Now always mounted; only the secrets component, not peoplePlay/hushPlay/icePlay/etc. Probe `screenshots/_r24secrets.mjs` GFX=low and GFX=mid: crack wall dust mesh present, no page errors, `screenshots/run24/crackwall-low.png`.

## Brief 7 gaps (Run 25 audit, code read 15 Oct)
| Item | State | Evidence |
|---|---|---|
| Larger heads | gap | Head group scale hero 1.0 / NPC 0.96 (actors.tsx). |
| Anime eyes, per-character shape/size/colour | partial | `LushEyes` has iris/pupil/one highlight; one shape for all, only `wide` and colour vary. |
| Nose/mouth/blush/brows | covered | `LushSkull` noses, `LushMouth`, `LushBlush`, `LushBrows`; no freckles in src. |
| 12 expression states | partial | `pickFace` only mouth+brows (smile/grin/o/line/frown/cat); eyes never change except blink/sleep; no excited/curious/confused/embarrassed/determined. |
| Expressions driven by gameplay | partial | `live.npcMood` set by feast/pranks/scares/worried; no greet smile, no puzzle-solved celebration. |
| Hair locks, varied styles, motion | partial | `StoryHair`/`NpcHair` styles exist; hero hair swings via `hairSwing`. Not re-audited for clumps. |
| Role outfits/props | partial | `NpcOutfit`/`NpcProp` per look; not audited per role. |
| Body language | partial | wave/sit/scare/mad poses exist; no celebrate/point. |
| Dialogue face change + text reveal | unverified | Not audited this run. |
| Horse/world style pass | gap | Later stage. |

## Run 25 (Brief 7)
- [x] Audit: HeroHead (heroes.tsx) already draws hero + villager faces via lush/face.tsx; `pickFace` only drove mouth+brows, eyes were one shape for all. Gaps table above; brief saved to docs/brief7.txt.
- [x] Shared expression system `world3d/expression.ts`: 12 brief states + neutral -> mouth/brows/eye mode (open, happy ^^ arcs, wide small-pupil, half sleepy lid, squint, closed) + embarrassed blush; `moodExpr` maps old `live.npcMood` names. `LushEyes` gains anime iris (dark rim, lighter lower crescent, pupil, big + small highlight), per-id eye shape (round/almond/doe/droopy/small-iris) and iris colour (`npcEyes`/`npcIris`, a look's own colour wins). `quirk` brows for curious/confused. `live.heroExpr` scripts the hero face. Test `scripts/expression.test.mjs` 2/2.
- [x] Larger cartoon heads: hero 1.07, villagers 1.02, kids 1.1 (were 1.0/0.96/1.05), grown about the neck. Hero close-ups front/3-4/side/back/gameplay (`screenshots/_r25faces.mjs hero`): hair stays side-parted and attached, reads from behind, no freckles; `screenshots/run25/hero-sheet.png`, all 12 expressions `screenshots/run25/hero-expressions.png`.
- [x] NPCs migrated (same HeroHead path): 8 Oakstead villagers with forced moods, varied eye shapes and colours (amber, green, blue, violet), `screenshots/run25/npc-lineup.png`. `live.noBlink` stops probes catching a blink at swiftshader fps.
- [x] Gameplay-driven expressions (heroFace.ts): a correct math answer (mathStreak rises) -> hero laughing, villagers within 14 m excited, kids surprised for 2.8 s; walking up to someone (nearNpc) -> happy (kids curious) for 2.4 s; talking keeps the speaker's eyes/brows while the mouth flaps. Timed, never overrides feast/scare/worry/mad moods. Not yet verified in a live math fight by probe.
- [x] Run 25 suite: tsc clean; node tests 275 pass / 3 fail (known og:image, now numbered #110/#117/#118 after 2 new tests); qa-paddock-bridge, qa-save-roundtrip, qa-save-damaged RESULT ok; `npm run build` ok; _mountprobe 9/9, _rideprobe 8/8, `GFX=low _sweep` 48 shots, exit 0, no page errors.
- [x] (was open) Eyelid patch fixed in Run 26; hair, roles and poses done in Run 26; see below.

## Brief 8 (gameplay) gaps (Run 27 audit, code read 15 Oct)
| Item | State before Run 27 | Evidence / Run 27 change |
|---|---|---|
| 1 Z-targeting | partial | Z/L locked the nearest foe only (18 m), yellow ground ring, no LOS/angle, no cycling, no NPC/sign/chest targets, no gamepad. Run 27: `targeting.ts` ranking + green billboard triangle, Tab/touch Next, gamepad LB/LT. |
| 2 Lock-on movement | partial | Faced target, back-walk (reversed gait phase in actors.tsx) and capped diagonal existed; lock strafe was inverted (A went right). Fixed. |
| 3 Backflip / side jump / roll | gap / partial | `live.flip`, `sideHop`, `backflips` fields were dead; roll (C) exists; no jump attack. Run 27: backflip + side jumps. Jump attack still open. |
| 4 Camera + ledges | partial | Camera collision (`_camcol`), lock framing and lerp existed; no ledge auto-jump, no hard-landing recovery. Run 27 adds both (ledge hop not probe-verified). |
| 5 Contextual A / green B | partial | Touch button had a context label; desktop A was a static "A · Action"; signs said Talk. Run 27: shared `actionLabel()`, Read/Listen/Look for signs/stones/well. |
| 6 Sword/shield/knockback/block | exists | `sfx.block`, `live.knock`, shield guard factor, combo swing timing in actors.tsx. Not re-verified. |
| 7 Chests | exists | Chest open sequence, `chestAlreadyLooted`, rare-item fanfare, `getItemAloft.tsx`, `need` gates. Not re-verified this run. |
| 8 Ladders/vines | exists | `climb.ts` ladders + `walls.ts` wall climb states. |
| 9 Bombs/cracked rocks | exists | `bombRocks.tsx`, `crack.tsx`, `live.smashed` persistence. |
| 10 Grass + drops | exists | `longGrass.tsx`, `lush/grass.tsx`. |
| 11 Lift/carry/throw/push/pull | partial | lift/carry/throw (heldRock/heldWood/carry), push blocks (`shoveBlock`); pull not found. |
| 12 Doors/keys/switches | exists | `puzzles.ts` doors/keys/switches, saves. |
| 13 Enemies/hearts/i-frames | exists | `heroFlash` i-frames, foe state in WorldCanvas. |
| 14+ items, water, horse, songs, saves | exists | bow/boomerang/bombs, swimming, horse+carrots, `songs.ts`, `saves.ts`. |
| Gamepad | gap | No gamepad code at all. Run 27: standard-mapping poll in `input.ts` (not hardware-tested). |

## Run 26 (Brief 7 step 5)
- [x] (a) Eyelid patch: sleepy/sad/squint lids now use the skull's own lit skin material, and brows sit above the lid. Close-ups `screenshots/run26c/npc-lineup.png`: no visible patch.
- [x] (b) Hair: `roleStyle.ts roleHair` picks a stable style per villager (long/braid/pony/bun; kids neat/messy or tails; adults wavy/messy/parted/spiky/short). A named style now beats `longHair` (Lily's braid used to render as loose long hair). The bun is wound from 3 locks with a cloth tie. Hero hair unchanged (side-parted, swept). Test `scripts/role-style.test.mjs` 2/2.
- [x] (c) Roles: `npcRole` (kit/prop -> farmer, shopkeeper, guard, scholar, magical, musician, child). `roleGear.tsx` adds a farmer bandana plus a straw hat for 2 in 3 farmers, a shopkeeper coin pouch, a scholar strap/scroll case/quill, a glowing star brooch for magical folk, a lute on the back for musicians (flute prop, or 1 in 3 plain-vest villagers), and a kid ribbon or toy sword. Static flat meshes, no per-frame cost. `screenshots/run26/cast-sheet.png` (front + back).
- [x] (d) Body language from `live.npcMood`: excited -> fists-up celebrate, surprised/scared -> startle, curious/confused -> hand to chin with head tilt, happy (greet) -> wave. Standing villagers only, because returning early would freeze a walker's legs. Startle and celebrate seen in `screenshots/run26b`/`run26d`. Wandering NPCs keep walking without the pose.
- [ ] (e) Dialogue portrait + text reveal: not started. The dialogue box is rendered inside OverworldScreen.tsx, which has another worker's uncommitted edits.
- [x] Run 26 suite: tsc clean; node tests 277 pass / 3 fail (known og:image #110/#117/#118); qa-paddock-bridge/roundtrip/damaged RESULT ok; build ok; _rideprobe 8/8; _mountprobe 8/9 on the first try ("left side used"), then 9/9 on a re-run; `GFX=low _sweep` 48 shots, exit 0 (first try died at shot 10 when `__controlsTest` disappeared, which looks like a reload from the other worker's edits). One cast probe on :8080 caught a "Maximum update depth exceeded" crash screen; the same probe against a clean worktree of my HEAD (:8091) showed no crash, so it likely comes from the uncommitted work in the shared checkout. Not proven.

## Run 27 (Brief 8 G1)
- [x] Audit + gaps table above; brief saved to docs/brief8.txt (untracked).
- [x] Z-targeting (`world3d/targeting.ts`): foes, bosses, people, signs/notes/stones, unopened chests are ranked by distance, line of sight (`solidWallBetween`) and camera angle (≤105°). Z/L toggles a sticky lock, Tab / touch "Next ▸" / pad Y cycles left-to-right, and the lock breaks past range or after 1.2 s without sight. Green billboard down-triangle marker that bobs and drops/spins in on lock. Probe `screenshots/_r27target.mjs`: locks meadow-e1 (kind foe), marker bob measured, `screenshots/run27/target-marker-low.png`.
- [x] Lock-on movement: the hero turns smoothly to face the target. Lock strafe was inverted (A went right) and is fixed. Back-walk uses the reversed gait. Probe: retreat while facing (face error 0) and circle while locked both pass.
- [x] Backflip (back + jump while locked) and side jumps (left/right + jump) use their own ballistic arcs (backflip 0.55 s, side jump 0.42 s) with a hip-pivot somersault or tuck lean. Collision follows the normal path. Landing recovery is 0.16 s, presses mid-hop are dropped, and a freeze cancels the hop. Probe: backflip 2.8-3.4 m landed (mid-air 0.6 m), side jump 2.6 m landed, one flip per press.
- [x] Contextual A: shared `actionLabel()` drives the desktop blue A button (label pop) and the touch button. Probe: NPC → Talk, oak-note → Read, open field → "". `screenshots/run27/a-prompt-npc-low.png`.
- [x] Ledge auto-jump and hard-landing recovery are in, but the probe (`_r27ledge.mjs`) found only steep terrain slopes, which the slope system handles, so the ledge hop is not probe-verified yet.
- [x] Gamepad standard mapping in input.ts (not hardware-tested).
- [x] Suite: tsc clean; node tests 277 pass / 3 fail (known og:image #110/#117/#118); qa-paddock-bridge, qa-save-roundtrip, qa-save-damaged RESULT ok; `npm run build` ok; _mountprobe 9/9 (first run 8/9, flaky, passed on two reruns); _rideprobe 8/8; `GFX=low _sweep` exit 0.
- [ ] Open: the old screen-fixed yellow ▼ lock overlay in OverworldScreen.tsx still shows next to the new marker (file left alone, uncommitted work in it). Chest "Open" A label not probe-confirmed (meadow chests are pre-looted by test gear). No jump attack. Items 6-13 audited only, not changed.

## Run 28 (Brief 8 G1 cont.)
- [x] Removed the old screen-fixed yellow ▼ lock overlay from OverworldScreen.tsx. Only that hunk is committed; the other worker's uncommitted edits stay unstaged.
- [x] "Maximum update depth exceeded": not reproduced on the cast probe (`_r26cast.mjs run28`, 9 NPCs, no errors). The likely cause in committed code: store selectors returned a fresh `[]` (`s.defeated[worldId] ?? []`, `s.collected[...] ?? []` in OverworldScreen and secrets TempleDigits). zustand 5 loops forever on unstable snapshots. Both now use a stable `NO_IDS`.
- [x] Fixtures (`screenshots/_r28fixtures.mjs`): the real meadow axe chest is reset with `qaForgetChest`. A shows Open, F opens the chest math sheet, and the solved result grants the axe once. The opened state is saved, after which the prompt is gone and a second unlock gives nothing. Lid and major-treasure moment: `screenshots/run28/chest-reward.png`. Ledge: running off the upper village terrace auto-jumps once and lands with recovery; a flat run gives 0 hops. RESULT ok.
- [x] Key chests (`need: "key"`) now need the small key. A stays blank and F says it's locked.
- [x] Jump attack while Z-targeting a foe: forward + B leaps in. Probe `_r28combat.mjs`: kind-3 leap, foe hit (hp 5). `screenshots/run28/jump-attack.png`.
- [x] Push/pull: a stone moves only when walked into, or when dragged with F held (grab-pull). Not probe-verified (needs a temple block room).
- [x] Grass hearts: some tufts heal through the store's `healGrass`, and only when hurt. Not probe-verified.
- [x] Items 6/8/9/12/13 re-read: hit window (swingU 0.14-0.82), foe knockback slide, foe 0.42 s i-frames, hitstop, hero `heroFlash` i-frames, shield block, ladder/wall climb states, bombed rocks persisted in `smashed`, door/key/switch runtime. These already existed, so no change.
- [x] Suite: tsc clean; node 277 pass / 3 known og:image fails; paddock-bridge, save-roundtrip, save-damaged ok; build ok; mount 9/9; ride 8/8; GFX=low sweep 48 shots, 0 page errors.

## Run 29 (Brief 8 G1 cont.)
- [x] Push regression found and fixed: with the new push/pull rule the hero ran straight through a stone at run speed and moved it about 0.2 m. The hero now moves with the stone at 2.4 m/s, a wall or shut door stops both, and contact holds.
- [x] Every temple push puzzle solves (`screenshots/_r29push.mjs`, stones lined up axis by axis, front stone first): cavern, marsh, grove, lake, waste, echo, ridge (straight rooms); crater, grave, spire (switch-first rooms, z leg then x leg). platesOn true in all 10.
- [x] Grab-pull (`_r29pull.mjs`, Sun Hollow cb1): backing away without F leaves the stone (0 m); holding F pulls it 7.9 m. `screenshots/run29/grab-pull.png`.
- [x] Grass hearts (`_r29grass.mjs`): a hurt hero (hp 116) gets 3 hearts from 36 tufts (hp 128); at full health 7 tufts give none. `screenshots/run29/grass-heart.png`.
- [x] Item feedback: bombs, arrows and seeds now say "Out of …" with a block sound, instead of failing silently.
- [x] Touch: blue A for the contextual action, green "B · Sword" (OoT colours).
- [x] Items 14+ audited, already in place: dive/swim (`live.under`), Mount label, six songs with effects (`songs.ts` applySong), chests that don't duplicate, room-warp fades, saves.
- [x] Suite: tsc clean; node 277 pass / 3 known og:image fails; paddock-bridge, save-roundtrip, save-damaged ok; build ok; mount 9/9; ride 8/8; GFX=low sweep 48 shots, 0 page errors.
- [ ] Open: the meadow Sun Shrine stones (mb/mb2) couldn't be reached by the probe (the hero is held at x=-93.6 near them); not checked whether that predates this work. The song-driven puzzle sweep and the "can't use here" message are not done.

## Run 30 (G1)
- [x] Meadow Sun Shrine: stones sat inside the shrine collider + outdoor shove clamp at -66 + shrineOpen never set (pre-existing, confirmed on 6a5b305 :8091); stones/plates moved, outdoor shoves unbounded, plates or Oak's Song open it (saved flag). Probe _r30shrine2.
- [x] "Can't use that here." for ranged items indoors / swimming / bombs+boomerang mounted. Probe _r30cantuse (indoor bow: hint, no arrow spent).
- [x] Song puzzles end to end (_r30songs): Oak at shrine opens it; Storm at crag sets bombRock; Sun flips day + fills hearts; Lullaby hush 18; Oak at a temple mouth now warps in (gateUse was never consumed: fixed).
- [x] iPad touch 1024x768 + 1180x820 (_r30ipad): all buttons on screen, ≥44px, none over the hero; Lock/Next/Unlock never swing; focus lock now shows "Unlock".
- [x] Regression: boss math quiz (wrong keeps quiz, right clears), clearWorld → hub, save round-trip, boss arena probe.

## Run 32 (brief11)
- [x] Mouth fix: removed the lip-roll relief mouth (the red "strawberry" ring) and flattened the skull groove/lip ridge; hero and NPCs now share a thin tapered brown-rose anime line with a faint lip tint. Close-ups run32/hx-neutral, npc-0-smile.
- [x] Face polish: slightly pointier chin, smaller hero nose, pointed ear tips, blush varied per character (soft oval or three hatch lines, high under the eyes, away from the mouth). No freckles.

## Brief 9 gaps (Run 31 audit, code read 16 Oct) — only what was still missing
| Item | State before Run 31 | Run 31 |
|---|---|---|
| Breakable pots/crates | gap: no pots in the world (only quest/push crates) | `breakables.tsx`: 5 pots + 2 crates by spawn/village edge; sword/spin shatters into instanced shards, `sfx.smash`, drop once (saved `meadow:break-*`), collision only while whole. |
| Cuttable bushes | gap: bushes decorative only | 4 bushes: leaf burst, `sfx.rustle`, first-cut drop saved, regrow 40 s, never solid. |
| Dialogue skip | partial: typewriter existed, a press mid-line did nothing | Space/A mid-line completes it; next press advances. |
| Region music | exists | field/town/night/forest/water/dungeon/keep/boss/battle/shop beds, dwell + same-theme rules, fanfares and `sfx.secretFound`; not changed. |
| Footstep/impact variation | exists | `sfx.step` per-surface with per-step variation (`stepVoice`), `sfx.land` by surface. |
| Shield block | exists | guard factor, `sfx.block`, boss guard probe passes. |
| Game over / respawn | exists | `GameOverScreen` → continue last save. |
| Lever | gap (no lever type) | not added; sword-hit switch knobs exist and stay on. |

## Brief 10 gaps (Run 31 audit)
| Item | State | Run 31 |
|---|---|---|
| 1 stale input after menus/talk | gap: the Space that closed talk/quiz could come back as a jump; queued presses survived | `flushInputs()` on talk/pause/quiz close (frame edge + store subscription); Space begun inside the box never jumps. Held-key repeat already ignored. |
| 1 accel/turn/landing | exists (speed easing, turn rate `live.turnRate`, `sfx.land`, hop recovery) | not changed. |
| 2 ladder/vine exits | exists (`climb.ts`, `walls.ts`) | not re-verified this run. |
| 3 chest/switch/doors | exists (chest open sequence, `chestAlreadyLooted`, `rt.switchOn`, door meshes) | not re-verified. |
| 4 enemy strategies / walls | partial | not done this run. |
| 5 NPC face + stay still | exists (`actors.tsx` faces hero, wander gated by `talking`) | verified by code read. |
| 6 landmark secret, 7 ambient zones, 8 scale audit | open | not done this run. |

## Run 31
- [x] Breakable pots/crates + bushes (843cc1c). Probe `_r31break`: collision while whole, 3 pots broke, coins +6, saved flags, no collision after, bush drop once.
- [x] Dialogue skip (f2d46cf, OverworldScreen hunks staged alone). Probe `_r31skip`: text +100 chars on one Space mid-line.
- [x] Stale input flush (0836159). Probe `_r31stale`: normal tap queues, stale tap doesn't, queued swing/talk dropped, quiz close flushes.
- [x] Sword audio: light vs heavy procedural whoosh (finisher/jump slam heavy); no metal "shing" on a miss; contact-frame world test (u 0.32, once per swing) plays stone/wood/metal(+clang, sparks) only when the tip meets a wall, stone or shut door, never in open air; foe hits keep strikeFoe material voices; draw/sheath sounds on holding change. Probe run32/_push.mjs: stone swing {swing,mat-stone}, air swing {swing} only.
- [x] Zelda block push: F/A held while squarely facing a face (look>0.82, centred within 0.62 m; optional Block.faces) -> braced pose (palms on the block, lean, back leg out), 0.5 m steps at 1.55 m/s with 0.35 s pauses, grid-aligned to the start; release settles to the nearest step, walls/clamp/shut doors undo the step with a thunk, settle thunk on a plate; stone/wood scrape per step. Walking in without A no longer shoves. Grab-pull unchanged. Probe run32/_push.mjs + _pushshot.mjs.
- [x] Story hearts (src/game/hearts.ts): personality, dream and fear for Mira, Ash, Nora, Pip, Nana, Gran, Bram, Sela, Holt, Cobb, Flint, Fern; optional "About you?" pick (with "See you." where the line had no menu) whose last line remembers jewels, worlds cleared, Rook, the horse and the three-year skip. Canon kept (Oak, jewels, Veyr, Rook, years>=3); nothing religious. Probe run32/_hearts.mjs.
- [x] Hero arm definition: soft bicep swell under the cream shirt below each sleeve (hero only). Shot run32/hero-front.png. Hair/locks not changed this run.
- [x] Foe swipe re-checks the wall when it lands (22dc685); boss probe 0 fails.
- [x] Run 31 suite: tsc ok; node tests 277/3 (known og:image); paddock/damaged ok, roundtrip ok on re-run (first run crashed mid-HMR from the shared checkout); build ok; mount 9/9; ride 8/8; GFX=low sweep exit 0.
- [x] Hair: anime locks for every style (narrower, sharply pointed, lifted so the scalp shade separates each clump), layered mid tier (alternate locks stop higher), layered bangs (back tier under the front tier); hero keeps the side part and sweep. Short styles lift over the ears; ears moved out/flared with a longer pointed tip. Shots run32/hero-front, hero-side, hero-back, npc-hair-grid.
- [x] Hero nose: soft radial normals and a lighter tone (facets no longer go dark); bicep swell a little larger/forward (still subtle). Close-up run32/hx-neutral.
- [x] Push auto-sheathe: while braced the hand sword hides and the back sheath shows (sheath sound on brace, draw sound on release). Shot run32/push-pose.png.
- [x] Dialogue: a 4-choice menu uses a compact row (still 44 px touch height) and the 4 key picks the fourth; hint shows the number range.
- [x] _r30shrine2 (untracked) holds W+F continuously (push now needs A); RESULT ok, both stones at z 35.6, shrine opens. Suite: tsc, node tests 277/3 (og:image), paddock-bridge, save-roundtrip, save-damaged, build, _mountprobe 9/9, _rideprobe 8/8.

## Run 33
- [x] Pots/crates/bushes spaced ≥3.5 m (2e52111). `_r31break`: one swing breaks exactly one pot (+3 coins, one save flag); no collision once broken; bush drops once.
- [x] Foe strategies (2e52111). Plusling = charger: hiss/back-step wind-up, then a gallop; the charge ends when it hits a wall. Timesprout = ranged: keeps 6-9 m away, strafes, plants and rears for 0.55 s before each shot, and shots stop at walls. Glyphite = post guard: frontal block except just after its own swipe, 3 m leash. In the meadow, odd-id pluslings become timesprouts, so the field mixes all three. `_r33foes`: ranged held 8.1-8.9 m and shot; charger closed to 1 m in bursts; guard blocked frontal cuts (hint flag set, no damage).
- [x] Sun Meadow landmarks + secret (a2af80e). Lone hilltop tree (60,-31), ruined watchtower (42,10), arched stone bridge over the east stream (z -44; deck walkable, peak +0.7 m, hero never swims). The pale cracked outcrop face (54,-19.6) blocks the alcove until a bomb opens it (saved `meadow:crack-wall`); inside is the 50-coin `crackchest` (math proof, saved once). `_r33meadow`: wall collides before and not after, coins +50, chest looted.
- [x] Ladder/vine exits (5f9ffc7). The lookout top exit set no height, so the hero dropped through the deck to the ground: it now lands on the deck, with a deck floor added. The 46 m fork ladder let go at the top: it now holds you there. Orchard, treehome and bottom exits were fine. Vine walls roof/woods crest onto the ledge; alley ended 0.4 m below its crest and not grounded after the crest (probably the probe's held W walking off the 0.95 m ledge; not confirmed).
- [x] Scale audit (code read + bbox; no changes). Chests are 1.0×0.75 m (big 1.4×1.0) against a hero of roughly 1.9-2.2 m: hip height, fine. House doors are about 3.5 m including the frame, so the hero clears them. Lookout ladder rungs are 0.55 m apart (fine) and its deck rail is 0.55 m (low, but reads). The fork ladder rungs are 3.6 m apart, but it's a giant fork gag. Fences not measured. My automated hero measure picked up the shadow/props (3.25 m), so it isn't trustworthy.
- [x] Elf ears: the lobe stretches into a smooth tapered point leaning up and back (one leaf shape, no stuck-on cone); six lifted, pointed locks over the back of the head. Shots run32/ear-side, ear-q34, c-hero-back.
- [x] Distinct outfits (src/game/outfits.ts): a villager repeating an earlier tunic+sash pair gets its own sash from an earthy palette and a slight tunic shade shift (hashed by id); guards keep the uniform. Shot run32/c-crowd.
- [x] Dialogue expressions: OverworldScreen publishes the on-screen line (live.talkLine); lineExpr reads plain cues (afraid/worry, sorry/goodbye, !!, questions, dreams) and the talking face uses it unless the villager already has a mood. Probe run32/_tl.mjs (Tallow "!!" line), shot c-talk-face.
- [x] Listening villagers: NPCs within 5.5 m of a conversation turn their head toward it (eased, capped ~40 deg, never while walking). Shot run32/c-talk-wide.
- [x] Hero idle looks: turns head/eyes toward a sound cue (explosions, the town bell) for ~1.4 s, and after 2.5 s standing still sometimes glances at a landmark in view (the Oak, the castle keep). Subtle; no new probe numbers yet.
- [x] Run 32d: head-turn probe hooks (live.gazeA, live.npcListen) and idle glance limited to the current world's landmarks
- [x] Run 32d: side hair lifted over the ear so the elf tip shows from the front; ear tip flares out (NPCs share the same skull/ears)
- [x] Run 32d: original sorrow (story) and reunion music cues; combat music near enemies already existed (battle bed + 2.6 s calm-down)

### Run 34
- [x] Alley vine top exit: the hero now lands on the ledge and stays grounded (y 7.35 = crest). The stick is ignored for 0.45 s after cresting so holding Up doesn't walk you off the back (5979ac7).
- [x] Interaction feel: the chest lid hinge, reward reveal and door slide were already in place. Added a plate click as a plate sinks, a switch clack, and door sounds by material: wood/stone doors creak and grind, iron shortcut gates rattle, and each door thuds at its end stop. Probe _r34puzzle: plate 2, switch 1, gate 1 (5279e6f).
- [x] Pots lift and throw: A/F lifts a pot (label "Lift"), you carry it overhead in the bomb pose ("Throw"), and A/F throws it on an arc. It shatters where it lands and drops its prize once. Probe _r34pot: held p4, broken 1, saved (1a115bd).
- [x] Enemy polish: a sword hit already caused knockback and the defeat topple+poof was already in place. Arrows, seeds, boomerang and bombs now knock foes back too (3.6 m in the probe). Drops come from one place, a kill can only happen once (defeated check), so drops can't double (88e3947).

### Run 34b
- [~] Carry pose: the arm branch now ignores the stale bomb follow-through and the elbows straighten (e8dda13). The pot sits higher (latest commit). In the probe the arm joints read rot.x ≈ -2.9 (overhead), but from the chase camera the hands still look low. The rig needs a closer look.
- [x] Thrown pots shatter on a foe they fly into and hit it for 2, with knockback (683b55e). Probe _r34b: glyphite hp full → 8.
- [x] Double-drop probe _r34b: drop roll forced, the kill overlapped with 2 pot hits + an arrow, then 5 more hits on the spot. Result: 1 drop, defeated once.
- [x] Oakstead: chimney smoke and night window glow were already in. Added a timber roof, crank, rope and glinting water to both wells. Thrown rocks, arrows, bombs and pots splash and leave a ripple in ponds (2b7b883). Probe _r34water: waterHitN 0 → 1. No lights or shadows, so it stays cheap on low.
- [x] Run 37: music cue probe log (window.__cueLog) + screenshots/run32/_cues.mjs
- [x] Run 37: side hair lifted higher over the ear and ear tip flared wider so the point shows from the front; NPC side shots at a true 90°
- [x] Run 37: emotion body cues: nervous side glances on worried lines, forced smile ("I am fine"), sad head/shoulder sink, small fist pump after big finds

### Run 34c
- [x] Carry arms: nothing overrode the pose. The arm z sign was wrong: +z on the left arm swung both hands inward into the head/hair, so they were hidden. Now arms -3.12 with z opening outward, and the pot rests on the hands (hand world y = hero +1.69, pot base +1.7) (ddae3da).
- [x] Pots splash: probe _r34potsplash. The pot thrown into the meadow pond hit inPond at x -102.4 and waterEntry fired (window counter 1). Earlier 0 readings came from __gameTest.live() being a different module instance than the one the probe imported.
- [x] Dungeon readability: torch pools + halos, more fill/fog range, per-temple tints, lighter marsh/fen moss and night-temple flagstones. _r34dng/_r34lum: average near-black 56% -> 28% (marsh 85->3, fen 85->3, echo 68->31, vault 77->47). Crater/hollow stay dark red by design.
- [x] Run 38: expression test counts the new forced expression (14) and checks forced/sad line cues
- [x] Run 38: elf ears point out to the side and slightly up (no longer swept back), hero and NPCs
- [x] Run 40: shaped 16-sided limbs (quads, calf, deltoid/bicep, slim wrist), legs +0.04 longer with the upper body lifted to match (a little taller)
- [x] Run 40: real shoes (round shaft, cuff, rounded toe, heel, outlined sole) replace the box boots
- [x] Run 40: torso with a chest and a nipped waist (tunic, villager shirt, bodice), smooth 24-sided
- [x] Run 40: real neck (slimmer, longer) with the head lifted onto it
- [x] Run 41: elf ear rebuilt as a medium-thick outline (straight top and lower edges from the tip, lower edge curling into a small up-turned lobe at the head), darker concha with helix rim and antihelix fold, hero and NPCs
- [x] Run 41: Body: oval thighs and calves with stronger shape, knee caps, slimmer forearms
- [x] Run 41: Body: shorter, slimmer tunic skirt so the legs show
- [x] Run 41: Body: defined chest and shoulder blades under the garment
- [x] Run 41: Body: shorter snug sleeves so the shoulder and upper arm show
- [x] Run 41: chest/blades flatter, knee caps same colour as trousers

## Run 42: bolder temples, Oakstead slab and wagon, foot grounding
- [x] Every styled temple has its own ceiling or sky: open sky for marsh, waste and ridge; a broken roof for fen; a leaf canopy for grove; a 46 m clock shaft with turning gears and spiral-stair towers for spire; a tree-ring dome for hollow; a barrel vault for grave; gold coffers for vault; a rock vault for crater; a crystal roof for echo; a water surface for lake.
- [x] Themed facade on every door wall, floor inlays that show each room's shape, and smooth curved round rooms (32 collision slices; they were 8 boxes).
- [x] Grove, lake, waste and ridge are themed too. 12 temples are styled now; cavern stays the natural cave.
- [x] Per-temple atmosphere table in WorldCanvas.
- [x] Reach probe: no puzzle points blocked and no hits on the main path in all 12 styled temples.
- [x] Marsh "wb1 won't move" was a test-script bug: since Run 32, pushing needs F held. `screenshots/_r42solve.mjs` holds F. Every marsh puzzle step passes. The one FAIL is the probe's "granted exactly once" counter, which read 0 after the grant had already happened.
- [ ] Crater solve: door 0, the fire eye, door 1 and five pushes pass. On the last push the hero ended up back outside in the meadow. Not yet diagnosed.
- [x] The bare cream slab near the caravan spot (greatRegions) is removed. The Oakstead wagon is rebuilt with spoked wheels, axles, a plank bed with side boards, a tongue, a crate and hay.
- [x] Hero foot grounding: per-foot terrain samples while walking too, soles tilt part-way (at most about 17 degrees), and the contact shadow lies on the slope.
- [ ] Broader Oakstead/Sun Meadow clutter audit not done yet.
- [x] Run 44: dialogue key handler sees the current typing state (About-you replies no longer stick on their second line)

## Run 43
- [x] Crater: talk/walk exit no longer fires while pushing stones by the gate (facing + stone guards). Run 43 solver: both stones reached the north row and the red-orange one its plate; the run died (HMR "no controls") on the orange stone's push onto its plate, so plates/door 1+ were not re-verified that run.
- [x] Marsh: no planks under the pit; pit water murky green on marsh/fen.
- [x] Oakstead audit: palisade stub boards, stray green decal, blank field sign (now labelled), lunch bell reshaped.
- [ ] Foot tilt: follow-cam hill shots taken (run43/after-walk-*); a clean pure side view is still to do.
- [x] Run 44: elf ear cups slightly across its width (details follow the curve), darker concha and lighter helix rim
- [x] Run 46: sad words beat fear words in lineExpr unless the line is about danger (Nora's 'Empty...' line gets sorrow + sad pose); tests

## Run 45
- [x] Years kid is a shared N64Person kid (grows up after the years).
- [x] Oakstead square "dark slab" was a gate-side palisade stub seen edge-on: runs under 7 m now cut.
- [x] Sun Meadow ridge "black stick" was an unlit lantern post: posts now carry a lantern box + cap.
- [x] Foot tilt checked with true side-on shots (run43/r45-side-*): uphill soles follow the slope, no fix needed.
- [ ] Crater solve: all 4 doors, plates, key and bowls PASS; the final jewel/relic walk died on an HMR "no controls" reload, so jewel/relic/save are unverified.
- [x] Run 46: sorrow phrase plays at most once per 8 s (Ash's 'Sorry' line had played it twice)
- [x] Run 46: N64Person honours tunic and trousers for hero-derived looks (years kid wears its green tunic)
- [x] Run 46: kids get no chest pads; adult chest a touch flatter

## Run 47–48
- [x] Crater solve ALL PASS end to end (doors, plates, key, bowls, jewel + relic once, pedestal empty, save/continue), run on a /tmp copy dev server so HMR can't kill it.
- [x] Shots: years kid (child + grown) and lantern posts by day (screenshots/run47).
- [x] Hidden hamlet: ruined cottage (walls, chimney, fallen beam), moved 30 m to flat ground at (-152, -230).
- [x] Castle road/gate/yard/side and mid-field audited: nothing unreadable found.
- [ ] Far lands (Whisperwood, Silverrun, Stoneback, Goldwaste, Mirefen, White Crown, Old Numer) can't be reached: the hero is clamped at ~260 m from the vale, and LAND_TRIPS is defined but unused. Nothing built there to audit.
- [x] Years kid tunic colour: fixed by the other agent in 053833a (not re-shot yet).
- [x] Run 46: ear has a deeper rounded bevel (rounder back edge) and a thicker helix rim/fold

## Run 49 (brief 12, world/gameplay)
- [x] docs/brief12.txt: summary of Payton's "135 ultimate overhaul" (world/gameplay slice).
- [x] Stability: tsc clean; node --test 277 pass / 3 fail (the expected og:image ones); vite build OK.
- [x] Chests: rare chests now creak their hinge before the jingle (common ones already did). Lid hinge, persistent open and big/small tiers already existed. Audio not listened to (code change only).
- [x] Puzzles (no softlocks): re-entering a temple whose plate row isn't solved puts the stones back where they started; solved rows keep theirs. Probe `_r49reset`: crater stone moved, out to meadow and back, stones at start, PASS. dungeon-puzzles tests 7/7.
- [x] Return-gate (Ashdoor) courtyard: three 26 m wall boxes and the 24 m root door were single boxes at centre height and floated off the slope; now 2 m blocks/planks on their own ground. Shots run49/before-pondW vs after-pondW, after-rootdoor.
- [x] Float probe (qa-float-probe, 10 meadow spots): remaining flags are flower heads, castle upper storeys, smoke puffs and ridge arches (intended).
- [ ] Not done yet: meadow landmark/grass/tree additions, village interiors, castle, water, ladders, enemies, ambience, lighting (most have earlier passes; see checklist above).

## Run 51 (brief 12: meadow secrets, landmarks, grass/trees, castle, water)
- [x] Brief points added to docs/brief12.txt (silhouettes, interiors, door locks, walk/jump splashes, pond/river/reservoir, ladder hands/feet, enemy sight, fading ambience, no dungeon birds).
- [x] Secrets outside the ~260 m ridge: abandoned camp (-620,170) -> (-116,24), echo glade -> (136,12), fairy ring -> (124,72); same rewards/flags. Most other outside constants belong to components that were never mounted (moves undone).
- [x] Abandoned camp: tent, fire ring, bedroll, pot, pinned note; mounted with the marshmallow secret. Probe `_r51camp`: F pays 5 coins once, flag saved.
- [x] Secrets talk spots take the controller's spare F press (they never fired before). Tested via the camp only.
- [ ] Horn Peak name trigger 28 -> 70 m: code only, not walked.
- [x] Grass by zone: darker under trees, dry straw at path edges, richer near water (shots run51/after-zone-*).
- [x] Landmark: weathered knight statue at (52,48) on the castle approach, broken shield arm in the grass, plaque (F). Shots run51/statue-*. Plaque text not probed.
- [x] Tree variety: birch in the meadow forest mix (one oak slot). Shots run51/birch-*.
- [x] Castle: keep pennants 1.7x longer and swinging. Shots run51/after-castle-*.
- [x] Water: jump landing in shallows throws a crown + wide rings; walk steps unchanged. Probe `_r51splash`: drop landing counted 1 crown, walking 0. A keyboard jump didn't register in the probe, so the landing was tested with a 1.6 m drop.
- [ ] Not done: calm pond vs river vs reservoir look, castle interior/door lock states, ladders, enemy sight, ambience fade.
- [x] Suite: tsc clean; node --test 277/3 (expected og:image); vite build OK; qa-save-roundtrip OK.

## Run 52 (brief 12: water kinds, locks, ladders, foe sight, ambience, spot tests)
- [x] Fairy ring at FAIRY_RING (124,72) is now mounted and visible: 11 mushrooms, lusher grass ring, pulsing glow, no point light. Probe: playing a song inside it pays out ("A fairy kissed the field").
- [x] F-spots: only 3 secrets.tsx F-spots are mounted (camp, echo glade, night window). Probe `_r52spots2`: echo glade shout +10 once, gold rupee +50, night window knock +5. All pass.
- [x] Horn Peak: walking straight at it, the ridge stops you 69.3 m away (right at the old 70 m edge). Now named from 85 m. PASS by walking.
- [ ] CLOCK_WOOD (2720,-3180) can't be reached. Its ClockWood component is never mounted (ExtraWhimsy). The Song of Time there sets live.songOpen, which nothing reads, so it was a no-op; anywhere else the song still warps home. Left as-is.
- [x] Found: 63 of 74 meadow enemies and 66 of 76 meadow crystals in fieldActors sit outside the ridge (unreachable). Run 54 brought 12 + 12 in (see below).
- [x] Water kinds: still water (village pond, small ponds, moat) is calm green-teal glass with slow swells; creeks keep the lively chop. Shots run52/before-/after-water-*. The Blue Lake temple water (waterfall columns, rippled tiles) was already its own style; unchanged.
- [x] Dungeon doors read their lock: walking up to a closed door says what opens it; key doors have crossed chains and a padlock (gold on the boss door). Probe `_r52doors crater`: all 4 hints right.
- [ ] Locked village house (manor) already shows boarded planks; my extra planks were reverted. Interiors "reasons to enter" not done.
- [x] Ambience: no birdsong or leaf rustles indoors (village houses on the town bed and the grove/hollow temples on the forest bed both chirped). Region layers already crossfade. Code only, not listened to.
- [x] Foe line of sight: a wall, house or trunk between you and the foe hides you; within 2.2 m it hears you; once angry it keeps chasing. Probe `_r52los`: on HEAD the trunk-hidden spot was noticed 3/3; with the fix 0/3 on the first clean run. Later runs are noisy because the foe patrols out from behind the trunk.
- [x] Ladders: limb cycle follows the climb (1.34 steps per m measured = one per 0.75 m), backward when climbing down. Pose shots failed (scene tinted red, no ladder in frame), so the pose isn't verified.
- [x] Suite: tsc clean; node --test 278/3 (expected og:image); build OK; qa-save-roundtrip OK.

## Run 54 (brief 12: far foes/crystals brought in, reasons to enter, ladder poses)
- [x] 12 of the 63 out-of-reach meadow foes moved inside the ridge, by id (MEADOW_MOVE in field.ts), so defeated flags in saves still match. Kinds kept. Four groups of three, 5–10 m apart: the broken watchtower (e9, e4, e5), the north-west wood edge (e6, e10, e11), the pond corner in the south-west (e12–e14) and the east wood edge (e18–e20). All are 80 m+ from spawn and 120 m+ from the village centre. Probe `_r54spots`: all 12 show up at their new spots (foeTrack). Shots run54/foes-*.
- [x] 12 of the 66 out-of-reach crystals moved in, by id (c8–c19), each 25 m+ from every other reachable crystal. Hidden corners: behind the knight plinth, the crown of the stone bridge, behind the camp tent, between the elder oak roots, behind the watch spire, the far edge of the echo glade, behind a glow-glade trunk, by the falls at the pond corner, and two at the ridge foot (NW, SE). Up on landmarks: the lookout deck (c16) and the tree-house porch (c17). CrystalSpot has an optional deck height `y`; a deck gem is only taken from the deck. Probes: all 10 ground gems collect (+2 coins each), the lookout gem collects when you top out the ladder, and the porch gem collects when you walk along the porch. Shots run54/crystal-*, deck-*, porch-gem.
- [x] The other 51 foes and 54 crystals stay where they were.
- [x] Reasons to enter (roomFinds.tsx): all 14 plain cottages (Pip, Nana, oak0–oak8, loft, smith, farm). Each has its own layout: the shared furniture is mirrored per house (Pip's never is, because its bunk is the sleep bunk), with two props of its own (toy box, spinning wheel, birdcage, bookshelf, fishing rods, flour sacks, potted plants, chopping block, dust sheets, armour stand, anvil, hay...). Collision follows the mirroring and the props. Each house also has one F find:
  - 7 clues that point at real secrets (the crack under the lone tree, the falls gem, the lookout gem, the fairy ring, the oak-roots gem, the knight gem, the bridge gem).
  - 4 small one-time coin rewards (5/3/4/2), saved by id like a chest. If your purse is full, the coins wait for later.
  - 3 story bits.
  Probe `_r54rooms`: all 14 houses entered by the door, F read, rewards paid once. Shots run54/room-*.
- [ ] Find wording is mine (environmental notes). The story/dialogue owner may want to restyle it.
- [x] Ladder poses: side shots on the lookout and tree-house ladders (run54/ladder-*). Feet sit on the rungs, knees alternate, the hero is on the near side of the rails with the arms raised. Hand-on-rung contact isn't clear from the side.

## Run 56 (verification, cottage finds, enemy variety)
- [x] Full suite on HEAD after Run 54: node --test 278 pass / 3 fail (the expected og:image ones); build OK; qa-save-roundtrip RESULT ok. Nothing to fix.
- [x] Cottage finds moved to the right wall between basin and table (local 4.55,-1.5), in clear view from the room middle; Nana's hint now "A tin on the stand". Probe `_r54rooms`: 14/14 read, the 4 rewards pay once. Shots run56/room-*-find.
- [x] Enemy variety: each moved group is one species, with its own coat and fighting style (same save ids). Ruin = glyphites (stone-grey, half-buried, guard, 10 hits). North-west wood = timesprouts (green, spear, keep about 6 m away and shoot). Pond = bog lizards (teal, close in, 5 hits). East wood = emberlings (rust, fast lunges about 10 m/s, spit). Probe `_r56foes`: numbers from one short approach each, not a played fight. Shots run56/foes-*.
- [ ] The original spawn-area foes and the lone foes are unchanged. Ruin glyphites are tougher than the pluslings they replaced (10 hits vs 8).

## Run 58 (horse polish)
- [x] Rider no longer floats over the horse: ridden, she stands at the rider's height (terraces, bridge decks, jumps) instead of on the bare terrain under it (this hunk landed inside 1ff54ad). Roof perches are off while mounted (the rider was lifted 2.2 m at the west cottage, -54.5,-109.3). Shots run58/loop-stuck-1 (before), after-stuck-1 (after).
- [x] A steep rise halts her and you stay in the saddle. At a full gallop on a slow frame the old rule in actors threw you off on the spawn hill (12.2,-39.4). Shots run58/north-after-thrown-1 (before), hill-halt.
- [x] Mount probe right 9/9 and left 9/9 (one earlier left run gave 4/9, a rerun passed; no mount code changed). Ride probe 8/8. Each run alone. Carrots and stamina unchanged.
- [ ] Still open: the camera goes into tree canopies while riding (run58/vis-far-ridden) and clips fence posts on the spawn-hill lane. The horse gets stuck in the fenced lane at about (12.9,-40.6). The mounted Space jump didn't fire from the probe, so the jump pose is untested.

## Runs 62-65 (horse: lane, camera, mount)
- [x] Riding camera: 16 collision samples while mounted. A wall or trunk pull also lowers the camera toward eye level and keeps it above the ground, so it stays a behind-the-rider view (48eff89, 7458517).
- [x] Left-side mount flake was real: with Ash nearer, F under the Mount prompt opened his talk quiz. With the horse in reach and the prompt saying Mount, F now mounts (008bd26). Left mount probe 9/9 three times.
- [ ] The castle "Too steep" spot (-21.5,130.9) was never looked at.

## Run 67 (canopy fade, house doors)
- [x] Low, wide canopies (the wide oak at -26.4,-192) fade with a dither when the camera is inside them or they block the view of the hero, instead of pulling the camera in (4aa79d6). Shots run67/trees-fade-*.
- [x] Riding past a house door no longer throws you off (12 drops on one ride from spawn to Oakstead); it only hints. Cave and gate mouths still set you down (a430398).

## Run 68 (north road)
- [x] The north road out of Oakstead (z -48..-35) is a rideable ramp: max rise 0.69 per 1.15 m within |x| <= 4.5, was 1.0 (1ca68ca). Spawn unchanged. The chest at (7.8,-34.6) still sits on its plinth. Ride probe 8/8. Shots run68/road-z-*.

## Runs 72-73 (east stream, wall blocks)
- [x] The horse won't jump down a steep bank into a creek; she halts at the top with a hint (cd0f8db). She used to get trapped in the east stream bed near (80,-41).
- [x] The east stream bridge spans both channels (x 73.6-94) and slopes bank to bank. It used to end 1.4 m above the strip between them (193478f). Ridden both ways.
- [x] Ridden into a wall, fence or creek bank, the horse stops instead of galloping in place; the vale creek bank no longer bounces her 1.5 m back (0abc135). Shots run73/steps-wall.
- [x] Ruin stuck spot (151.3,-69.2) is not a trap: the ruin opens east and through the arch.

## Run 75 (east ford, verification)
- [x] Shallow ford across the east brook at z=-6 (both channels), with stepping stones, a gravel bar and a cairn on each bank (d971177). Ridden east and west. Shots run75/ford-*.
- [x] Angled wall slide: a 45 degree slide along the ruin wall crawled at about 2 m/s because the Run 73 speed cut compounded each frame. It now only cuts speed when nearly head-on; the slide holds about 7 m/s. Head-on at the keep wall and the vale creek bank still stops her.
- [x] Full check: node --test 287/290 (the 3 expected og:image failures), build OK, qa-save-roundtrip RESULT ok, qa-paddock-bridge RESULT ok. Re-rode the drawbridge and the stream bridge after the speed change: no stops.

## Run 89 (helper bubble, Payton's feedback)
- [x] Helper bubble speaks rarely and in plain words (src/game/companion.ts). It says each enemy kind's name and what beats it the first time that kind notices you, once per save (saved as quests["seen-<kind>"], so old saves still load). It also answers what you just did (wrong answer, out of bombs) and gives rare help (each line at most once per 10 min, 40 s apart). All other asides are dropped. There is no "Hit Q to listen" nudge any more. Odd lines are rewritten ("The last door believed you" is now "Done! The door is open." and is not shown in the bubble). Shots: run89/tip-bog-lizard.png, and run89/spire-solved-quiet.png (no bubble during the whole Spire clock solve).

## Run 90 (Listen lines in plain words)
- [x] Plain-words pass over the Listen (Q) lines. I collected all 647 distinct strings that reach live.listen, and 463 odd, poetic or grown-up ones now show a short, clear kid line instead. The rewrites live in src/game/listenPlain.ts, a display-time map used by companion.listenLine. Lines that were already plain, NPC voices and story text are unchanged. scripts/listen-lines.test.mjs checks every key is still a line in the code, and that every new line is short and free of the flagged words. In-game, by real walking: first-sighting tips for Gray Fang, Grove Lizard and Stone Lizard each showed once. After a save, page reload and Continue, walking up to a Gray Fang again showed no tip. Q at game start showed "Day 1. Welcome back!". Shots: run90/tip-*.png and run90/after-reload-no-tip.png.

## Run 91 (world sweep: floating rocks, grass leaks, fire seats)
- [x] Sweep probes in screenshots/ (_r91sweep, _r91grass, _r91inspect, _r91cam). Fixed: the ridge-gate boulders that hung in the air (worst 3.8 m up, south of Oakstead) now sit on the ground; no grass under the east stream bridge (21 blades → 0); the hero sits facing the village fire on all three log seats (was facing away). Pell's table seats already faced the table. Most other flags were false alarms (sparkles, coins, roof parts, fences). Still open: water-edge blades, the possible sunk box at (2,-111), tree rows not checked. Shots: run91/before-*/after-*.

## Run 93 (Run 91 leftovers)
- [x] Sunk/buried: 31 flags checked. Fixed the plank walk at the Oakstead gate (it was hidden under the grass), the Sun Hollow stone wolves and dirt patches (were knee-deep), and the field ruin's low wall stubs. The rest are on purpose (house plinths, half-buried rocks, road pieces) or hidden and harmless. The white boxes at (149,-72) are the field ruin's stacked wall stones, not floating. The tall posts around (-26,-164) are bark strips on your treehouse oak and read as a tree. Grass: 17 blades stood in the water (raycast probe); river ribbons and spring pools now tell the grass where water is, so that count is 0. Tree rows: none of 4+ trees in a line among the ~295 trees, so nothing to change. Shots: run93/before-*/after-*.

## Run 94 (grass, pots, chests, sword feedback)
- [x] Tested with real V/F key presses. Cutting short grass now throws green clippings and makes a soft grass sound, once per swing. Coins and hearts only drop where grass really grows (the old roll ran every frame, so one swing could drop 3 coins, even on the road). Tall tufts use the grass sound instead of a second sword whoosh. Crates now break into wooden planks instead of clay bits. Pot and crate prizes pop out as coins or hearts you walk over. Broken pots and crates come back after 2 minutes once you are 12 m away; the first prize is still saved only once. Chest open, reward, save and reload checked: it stays open and gives no second axe. Shots and frames are in screenshots/run94.

## Run 97 (enemy hits and defeat)
- [x] Tested with real V presses on Bog Lizards and a Gray Fang. Hits already gave a white flash, a hop, a knock-back and a short stun. The worst gap was defeat: when a foe was beaten, the store's defeated list removed its body on the very next frame, so it just vanished (no topple, no poof, no defeat sound). Now a foe killed during this visit stays in the list for 3 s, so its topple, poof and defeat sound play out. Logs and frames are in screenshots/run97.

## Run 100 (Payton: gate path, hot air balloon)
- [x] Gale's balloon rebuilt and moved out of Oakstead to the open east-field meadow by the old ruin (148,-40, flat, clear, seen from Oakstead). About 1.6x bigger, ten gores (red, gold, sky blue, green, purple), crown ring, mouth ring, four ropes, wicker basket with a padded rim and a small burner; all static parts are one merged vertex-coloured mesh (plus the flame). Gale, the rope stake, the sign and the 'Hit F.' hint move with RIDE_AT; the old Oakstead hill, timesprout e57 and crystal c59 keep their old spots. It was mounted twice (z-fighting); now once. Real-input ride: paid Gale 8 rupees, boarded with F, flew, landed with 'Land here.' Shots in screenshots/run100.

## Run 104 (knockback, leash, bark)
- [x] Fang's bark was timed on the raw frame delta, so any slow frame (every frame on the probe box, a stall on iPad) let him bark each frame in a fight: 267 barks, gaps 0.05-0.1 s of game time. Now on the game clock: one bark when he first sees a foe (if he hasn't barked in the last second), then at most one every 2.8 s; measured 11 barks over 23.5 game s, gaps 1.3-2.8 s (`screenshots/_r104foe.mjs`, `/run104/after.json`).
- [x] Foe sword knockback 7.2 m -> 2.0 m (FOE_KB_V 72 -> 20; shots 3.6 -> 1.0 m). Measured per frame from the hit to the end of the 0.42 s stun with real V presses on Gray Fang meadow-e16: 2.00 m on every clean hit (`screenshots/_r104kb.mjs`, `run104/after-kb-meadow-e16.json`); before, the slide was 7.2 m and the fang left the frame (`run104/sheet-grayfang-hit-before-after.jpg`). Leash: a foe more than 16 m from its spot gives up, walks home at 2.6x amble and ignores you until it is within 3.5 m; hard cap 20 m. Walking a Gray Fang (meadow-e8) out 51 m: before it followed to 28.4 m, after it peaked at 15.9 m and settled 1.5 m from home.

## Run 107 (land foes and water)
- [x] Land foes stop at the shoreline. Any step (walk, charge, knockback) that ends in a pond, stream, creek or the moat is undone (bridges excluded), a patrol turns back home and a charge ends; Bog Lizards (driplet) may still wade. Gray Fang meadow-e16 lured across the east stream (4.25 m wide) with the hero on the far bank: before 15 of 108 sampled frames in the water and it reached 1.8 m from the hero; after 0 frames wet, it waits 7.6 m away on its own bank (`screenshots/_r107water.mjs`, `run107/sheet-water-before-after.jpg`). /tmp/r54copy (the 8096 server) resynced to the committed tree except the character agent's uncommitted files; qa-save-roundtrip RESULT ok.

## Run 109 (gameplay camera)
- [x] Gameplay camera at 1024x768: on foot 8.6 -> 6.2 m back, 2.72 -> 2.35 m up; ride 8.2 -> 6.9-7.8 m; Fang off the camera line; head-ray pull-in; foreground props fade (never what the hero is touching or pushing); low blockers lift the camera. Sheets: screenshots/run109/sheet-cam-near.jpg, sheet-ride-before-after.jpg. tsc clean, node --test 291/3 (the known og:image three), qa-save-roundtrip RESULT ok.
