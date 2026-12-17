# Real-input playthrough of the 8-temple story (App Store blocker #8)

Script: `scripts/qa-playthrough8.mjs` (dev server, Chrome + SwiftShader, `?quality=low`, enemies off as in the game).
Run one temple alone with `--only=<world> --pre=N` (N earlier temples marked cleared), or the whole chain with no flags.
SwiftShader runs the game about 5-8x slower than the wall clock, so every wait polls the game.

Legend: **pass** = done by the game from real key presses (W walk, Z lock, V sword, F open, Space talk, 3-6 C-button magic);
**helped** = a listed shortcut; **fail** = the game did not do it.

## Shortcuts used everywhere (helped)
- Long walks: the hero is warped a few metres from each gate / door / chest / boss, then walks the rest with W.
- Steering: W is held while the script sets the facing toward the target (stands in for the stick).
- Health top-up when low; magic-meter refill (40 s of game time) topped up instead of waited out.
- Cutscene-seen flags at start (intro, storybook, Mossbeard, rescue, Onyx swoop) and Garrow's first talk (`wayMet`).
- Temple puzzle rooms skipped (warp to the tool chest and the boss room). Bosses: see each row.

## Results (Run 406, Fri Dec 4 2026, night block)

| # | Step | Result | Notes |
|---|---|---|---|
| 0 | New save, boot to the Field | pass | cutscene-seen flags set (helped) |
| 1 | Green Forest: Grow the vine wall (3-6 key), climb over it (W), Grow the thicket, walk in | pass | first runs failed: taught at 5.2 m but cast reach 4.6 m -> **fixed TEACH_REACH_406**; meter refill topped up (helped) |
| 1 | Green Forest: tool chest -> Slingshot, guardian hall, altar stone | pass | warped to chest / halls (helped) |
| 2 | Sun Hollow: roots cutscene, Light taught, veil parted (key), walk in through the roots | pass | warped into Mossy Hollow (helped) |
| 2 | Sun Hollow: chest -> Bow, Thornmantis, Sun Jewel clears it | pass | eye shot is a placed seed (helped, Run 263) |
| 3 | Blue Lake: Dash taught, Dash across the ravine, walk into the blue arch | pass | failed first: dash ended ~0.7 m short in the ravine, hero stuck under the arch -> **fixed DASH_LAND_406** |
| 3 | Blue Lake: chest -> Swim Flippers, guardian, altar | pass | |
| 4 | Reed Crypt: Spark jump taught, jump onto the shelf, swim into the swirl | pass | |
| 4 | Reed Crypt: chest -> Grappling Hook, Brinecoil, Water Jewel | pass | |
| 5 | Cinder Pit: way in (Waystone shaft) | helped | entered with enter(); Garrow's talk (`wayMet`) set |
| 5 | Cinder Pit: chest -> Bombs, Ashmaw, Fire Jewel | pass | seed in the open mouth is placed (helped, Run 263) |
| 6 | Night Grave: walk in (W), chest -> Dark Goggles, guardian, altar | pass | |
| 7 | High Ridge: walk in (W), guardian, altar | pass | |
| 8 | Clock Tower: walk in (W), chest -> Time Freezer, guardian, altar | pass | |
| T | Far Tower: 8 marks open it, enter | helped | hook quest set + enter() (high-door hook climb covered by Run 235/243 tests) |
| T | Onyx (peaceful chain) / Onyx with `--enemies=1` (Z lock + V sword only) | pass | real fight: Onyx down after 130 s of real play, hero lived |
| E | Pip found, crystal taken, ending book read to the end | pass | |

Whole chain in one go (`node scripts/qa-playthrough8.mjs`, 11:04 PM CT, 28.9 min): **RESULT ok, 0 page/console errors**, 14 talk pages read with Space.
Bosses in the chain run with enemies off (the game's default since Run 291: walking into the guardian hall wins); the Onyx combat check used `--enemies=1 --pre=8 --tower=force`.

## Findings
- FIXED TEACH_REACH_406 (d7388a34): every magic now teaches only where it can be cast.
- FIXED DASH_LAND_406 (464799ee, 038d70ba): Dash always lands on the far pad.
- FIXED CLIMB_RESET_405 (ac6bf7f4): a ladder climb no longer follows the hero into a new world.
- Harness only: a warp issued the moment the hero is back on the Field (after `enter("meadow")`) is dropped by the spawn; the script now checks and retries. Not a player path.

## Run 407 (night block, Dec 5 2026 ~00:00-01:50 AM CT): the gaps from Run 406, real input

Scripts: `scripts/qa-playthrough8-gaps.mjs --seg=shaft|tower|puzzle` and `scripts/qa-touch-407.mjs` (iPad 1180x820, touch events through CDP).

| Gap | Result | Notes |
|---|---|---|
| Cinder Pit shaft: walk in, Garrow's talk, rumble, fall, jewel | pass | real keys; `scripts/qa-playthrough8-gaps.mjs --seg=shaft` |
| Real fights with enemies on | pass | Night Grave (206 s), Blue Lake (173 s); Onyx earlier (130 s); `--only=N --pre=N-1 --enemies=1` |
| Far Tower hook climb, hook quest 0 (chest from the Reed Crypt, drawn with its C key, V to fire) | **bug found, fixed, verified** | the ring is ~21.6 m over the eye; the aim stops at pitch 0.9 and the hook reaches 22 m, so from the ground it could not be hooked. **FAR_RING_REACH_407 (8e18fa27)**: a drawn hook tilts up to 1.5 near a gold field ring and locks onto it. Verified twice with real keys: W held until the reticle names `ring:farDoor`, V fires, door cutscene, hero ends in world `tower` (RESULT ok) |
| iPad touch pass | pass | no control overlaps (11 controls); stick walked 3.8 m; Jump button; B sword; look drag; A opened the chest (Slingshot); C diamond draws the sling, stick turns the aim, second C tap fires. Two harness fixes: the hero had to hold the sword (`grantSword`), and the jump/swing checks poll (the game runs 5-8x slower than the wall clock in SwiftShader) |
| Puzzle room: Green Forest room 0 | pass | door shut with empty plates; stones pushed with F + W (hold F to brace, as the game's hint says) onto both plates; door opened and the hero walked through |
| Puzzle room: Cinder Pit Stone Crossing | **fixed (Run 408 `5028f9e1`, Run 542)** | **Resolved:** Run 408 CROSSING_PEEK (`5028f9e1`) found the snap-back: the lava check called `resumeRuntime("crater")` every frame, which puts unsolved stones back at their start; it now reads `peekRuntime("crater")`. Both stones reach their plates and the hero walks across the filled crossing. Run 542: the walk from the entrance to the bridge stopped near z -8 because the first-visit `region_crater` intro cutscene holds the hero until it ends (not a bug; the QA walk gave up after 40 s). Past it, the old wall of fire (`FireAndBucket`, z -18) stood just before the lava-stream bridge (z -22) and knocked the hero back; Run 542 CINDER_FIREWALL removes it from the Cinder Pit only (hollow keeps it). Original Run 407 notes:  the open lava gap hurts (hp 44 -> 1 walking straight in). With F + W held behind the orange stone the hero's z only wobbles between -28.3 and -28.9 while `pushSteps` climbs past 28 (14 m of steps), so the stone does not travel to its plate (3 runs). Green Forest's stones moved fine with the same keys, a third run with F + W held continuously (no key re-send) gave the same result (`pushSteps` 60, hero still at z -28.4), so it is not the key re-send; either the stone is reset each step, the hero is held back while it moves, or the Crossing (a partition or wall in front of the stone, `blocked` revert) is the cause. Run 407 addendum: with the dev hook `__puzzleRt` the stone moves ~0.5 m then returns to its start each step (`pushSteps` keeps counting), with no wall, door or clamp ahead; see STATUS Run 407 addendum for the probes. Not a confirmed game bug yet; needs the stone's position read out (rt.blocks is not exposed to the page) |

Shortcuts in Run 407: Reed Crypt entered with `enter()` for the hook chest; hero warped 6 m from the ring; hero warped behind each stone.

## Run 412 (day block, Sun Dec 6 2026 ~8:50 AM CT on): temple puzzle rooms with real keys

Script: `scripts/qa-playthrough8-gaps.mjs --seg=rooms --room=<list>` (logs in `qa-logs-412/`).

| Room | Result | Notes |
|---|---|---|
| Sun Hollow room 0 (cavern0): two stones on plates | pass | door shut with plates empty; both stones pushed with F+W; door opened, walked through |
| Sun Hollow Root Weave (weave) | **bug found, fixed, verified** | walking the moss path the hero grabbed an invisible ladder at (5, -168) and climbed 46 m into the dark: the Field's giant-fork ladder was live inside every temple (same x/z numbers). **LADDER_WORLD_412 (11587adf)**: the Field's ladders and climb faces only work outside temples. After the fix the zigzag walks through to z -192 (harness also fixed: the room's north split wall is only open for \|x\| < 4.4) |
| Sun Hollow Vine Climb (vine) | pass | climbed onto the heart ledge with W (y 3.25); walked up to the chest until the game offered it, F, quiz (answered by hook, helped), heart chest opened |
| Reed Crypt room 0 (marsh0) | pass | door shut, stones pushed, door opened |
| Reed Crypt Reed Channel (reed) | pass | the way through is the midline over the deck (walked); the west lane entered from its open outer side, the current carried the hero 2.5 m north, he swam out onto the floor. Earlier fails were the harness walking into the lane's south lip. Note (not a stuck): the hint says "climb the middle deck to leave" but the deck's lane sides are solid; lanes are left from their outer sides |
| Clock Tower spire0 stones | pass | Run 411 |
| Clock Tower clock walk (clock) | pass | north door shut before; pads 1-2-3-4 walked; door chime; walked through |
| Cinder Pit Stone Crossing / Green Forest room 0 | pass | Runs 407-409 |

## Run 543 (NUM-38, Thu Dec 17 2026): iPad touch Grapple Hook + Bombs, and the VITE_STORE_BUILD=1 store build

Touch QA at an iPad viewport (1180x820, hasTouch, CDP/Playwright touch taps), Low quality, SwiftShader.

| Check | Result | Notes |
|---|---|---|
| Grapple Hook via touch, Reed Crypt hook room | pass | hero warped to the south bank (0, -336.3) facing the rings; C tap drew the hook; the aim already named the centre gold ring (17.1 m), so no nudges were needed; second C tap fired, hook went out>pull on the ring and pulled the hero over the moat to z -353.05 (far bank past z -351.5) |
| Bombs via touch: draw | **bug found, fixed, verified** | with the sword put away (itemsAway after idle), the first Bombs C tap did nothing and the bomb came out only on the second tap: the item-stow draw in gateItems (itemStow.ts) cleared wantBomb for the press that redrew the stowed item. **TOUCH_BOMB_DRAW (Run 543)**: the Bombs press now passes through the stow draw. After the fix the first tap takes the bomb out (held overhead) |
| Bombs via touch: throw, detonate, cleanup | pass | B tap threw the held bomb 4.5 m forward (forward dot 1.00); C tap blew it up; after the short post-blast cooldown the state is idle with no bombs left |
| Bombs via touch: place, detonate, cleanup | pass | C tap took a bomb out, second C tap placed it 0.8 m from the hero, next C tap blew it up and cleaned up (idle) |
| HUD control overlaps while hook/bomb are used | pass | 0 overlaps in every layout (base, equipped, marsh, hook drawn/after, bomb held, bomb in world, after bombs); 13-14 controls. The earlier "stick x Cheats" overlap was the dev-only Cheats button, hidden with noshot; the B/A double count in the check was fixed |
| Page/console errors | pass | 0 |

Store build: VITE_STORE_BUILD=1 VITE_AUTH_ENABLED=false npm run build, served with vite preview, checked in headless Chrome at 1180x820 with ?dev=1 and wand=1:

| Store-build check | Result |
|---|---|
| Title screen has no Sign in button/link | pass |
| 5 quick taps top-left do not open the dev wand | pass |
| F2 / backquote do not open the dev panel | pass |
| No Cheats button even with ?dev=1 | pass |
| Post-story live iPad HUD (stick, B, A, C diamond, menu, minimap): 0 control overlaps, 13 controls, no Cheats | pass |
| Clean boot, 0 page/console errors | pass |

Regression test: scripts/num38-touch-store-543.test.mjs.

## Run 544 (NUM-38, Thu Dec 17 2026 ~9:15-10:15 AM CT): real boss fights with enemies on, the last six temples

Script: `node scripts/qa-playthrough8.mjs --only=<world> --pre=<N-1> --enemies=1` (dev server, Chrome + SwiftShader, `?quality=low&enemies=1`), one temple per run, one Chrome at a time. Real keys: Z lock-on, V sword, C-key tools (hook rings for Brinecoil). Same helps as Run 407: walks warped, hp topped up when under 20, Thornmantis eye shot placed (seed).

| Temple | Boss | Result | Boss fight | Whole run |
|---|---|---|---|---|
| 1 Green Forest (`grove`, pre 0) | guardian | pass, cleared by the game | 196 s | 6.9 min |
| 2 Sun Hollow (`cavern`, pre 1) | Thornmantis | pass, Sun Jewel taken, cleared | 130 s | 4.9 min |
| 4 Reed Crypt (`marsh`, pre 3) | Brinecoil | pass, jewel taken, cleared | 199 s | 6.6 min |
| 5 Cinder Pit (`crater`, pre 4) | Ashmaw | pass, Fire Jewel taken, cleared | 207 s | 5.1 min |
| 7 High Ridge (`ridge`, pre 6) | guardian | pass, altar, cleared | 178 s | 4.5 min |
| 8 Clock Tower (`spire`, pre 7) | guardian | pass, chest -> Time Freezer, altar, cleared | 229 s | 6.0 min |

Every run: **RESULT ok, 0 page/console errors**, no soft-lock, no stuck phase, reward/clear given by the game. With Night Grave, Blue Lake (Run 407) and Onyx, every boss has now been beaten in a real fight.

Reed Crypt hook-room toast (from Run 543): "Ouch! You need the Iron Boots." is not a hook-room or far-bank hazard. It is the whole-temple outfit rule (Run 158 b37, `PLACE_OUTFIT.marsh = "iron"`): inside the Reed Crypt without the Iron Boots (or the Water Suit) the hero loses half a heart every 3 s, never the last heart, anywhere in the temple. The rule reads no position; the Run 543 touch test simply wore no outfit, and the 3 s tick happened to land with the hook pull. All outfits are free to wear from the Backpack (Clothes), and entering shows "This place hurts! Wear the Iron Boots". Not a bug; no change.

Regression test: scripts/num38-bosses-544.test.mjs.

## Not covered (honest gaps)
- Long walks between places (puzzle rooms: all listed rooms pass as of Run 412).
- Real iPad hardware (SwiftShader at Low quality only).
