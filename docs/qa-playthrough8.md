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

## Not covered (honest gaps)
- Puzzle rooms inside temples (warped past), the Cinder Pit shaft walk-in and Garrow's talk, the Far Tower hook climb, long walks between places.
- Temple bosses fought with enemies on in this chain (only Onyx was fought for real tonight; earlier runs 261-263 drove the temple bosses).
- Real iPad touch input (keyboard only, SwiftShader at Low quality).
