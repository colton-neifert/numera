# App Store-ready audit — main story (Run 254, Thu 19 Nov 2026)

Scope: the MAIN game only (new game → storybook → Pip's note → 8 temples → Far Tower → Onyx → ending → post-ending).
Extras (surf island, boat contest, extra weapons, minigames, riding Onyx) are monthly updates and are NOT blockers here.
Audit by reading the code at 66f41f6a plus two browser probes (`screenshots/_audit254.mjs`, `screenshots/_onyx_real254.mjs`).
Status column is updated as runs finish.

## Story path check

| Step | State at 66f41f6a |
|---|---|
| New game → opening storybook → Pip's note | Present (storybook "new", Pip's note found by you). Title screen boots, no crash. |
| 8 temples one after another | Present (`templePlan.ts`, `templeOpen`), tested in `order.test.mjs` / templePlan tests. |
| 1 Green Forest — Slingshot | OK: chest `gc` gives `sling`. |
| 2 Sun Hollow — Lantern | OK: Lantern relic after the temple (plus Bow chest). Sun Mirror not built (secondary tool). |
| 3 Blue Lake — Swim Flippers | OK: chest `lfl` (Run 249). Lake chest `lc` also gives the Boomerang. |
| 4 Reed Crypt — Boomerang | Boomerang is found one temple early (Blue Lake). Reed Crypt gives the **Grappling Hook** (`whook`, hook room). Works, but not Payton's list. |
| 5 Cinder Pit — Bombs | OK: chest `fc` gives bombs. |
| 6 Night Grave — Dark Goggles | **MISSING.** No goggles item at all; grave chests are rupees/heart. |
| 7 High Ridge — Grappling Hook | Hook comes from Reed Crypt (temple 4), so High Ridge has no tool of its own. Its secret gives the wind-cloth glider early (see 10). |
| 8 Clock Tower — Time Freezer | **MISSING.** No time-freeze tool; spire chests are rupees/heart. |
| Far Tower high door with the hook | OK (Run 235/243): 8 marks + hook ring → door cutscene → inside. |
| 7 floors | OK (Run 252/253): push-block, mirrors, math lock, timed lever, wolves/bats, knights, Onyx lair, top. |
| Onyx fight | **Real-input probe passed** (Run 254 audit): lock (Z) + sword (V) key presses only, no markDefeated; Onyx 18 → 0 in ~25 s of play, hero took 12 hits (44 → 13 hp) and lived. Only walking was helped (warp next to him). |
| Ending + post-ending | Storybook ending, endingSeen, gold Onyx, glider granted. |

## Blockers, most important first

1. **Night Grave has no Dark Goggles** (temple 6 tool missing). Needs an item, a chest, a backpack/HUD entry, and a reason to use it (see in the dark, show hidden things).
2. **Clock Tower has no Time Freezer** (temple 8 tool missing). Needs an item, a chest, a C-button/touch use and a use (freeze monsters and the Far Tower timed lever).
3. **Boss tip box overlaps the boss title bar on iPad.** On touch the helper bubble sits at top 6 rem, the big boss name + health bar sit at 4.6 rem, so the first seconds of every boss (all 8 + Onyx) are a pile-up.
4. **Hidden dev wand opens by 5 quick taps in the top-left corner.** A kid can open the cheat/dev menu by accident in the store build (it gives items, warps, writes to localStorage). Needs a harder unlock or to be off in the store build (Colton's call how).
5. **App icon is a placeholder** (generic arrow/person on black, `public/__grok/icon-*.png`), and the page description still says "restore the three jewels" (old story). Store needs a real 1024 icon.
6. **"Sign in" on the title screen.** If the store build keeps accounts, Apple requires in-app account deletion (guideline 5.1.1(v)); none found. Colton: drop sign-in from the store build, or add delete-account.
7. **React "two children with the same key" console error** while in the Far Tower (4x per load). Not a crash, but noisy and can make items flicker.
8. **DONE (Run 406, 2026-12-04): whole 8-temple chain -> Far Tower -> Onyx -> ending passes with real keys, shortcuts listed in docs/qa-playthrough8.md.** ~~**No end-to-end real-input playthrough** of the new 8-temple story. `scripts/qa-playthrough.mjs` / `docs/qa-playthrough.md` are from 26 Oct (old 14-temple order). Per-temple tests exist; the whole chain has only been stitched with test shortcuts.~~
9. **DONE (Payton's decision, 2026-12-04): keep both gliders.** ~~**Glider story mismatch:** High Ridge's secret already gives a "wind cloth" glider, but the ending says the leaf glider is Onyx's reward. Payton's call (move the ridge secret to something else, or keep both).~~ The ending text ("Onyx gave you a big leaf glider") does not claim it is your first glider, so no text change was needed.
10. **DONE (Payton's decision, 2026-12-04): keep the hook in Reed Crypt and the boomerang in Blue Lake.** ~~**Tool placement vs Payton's list:** hook in Reed Crypt, boomerang in Blue Lake (temple-plan.md wants boomerang at Reed Crypt and hook at High Ridge). Works today; moving it is a big rebuild of the Reed Crypt hook room. Payton's call.~~
11. Lower: secondary tools not built (Sun Mirror, Fishing Rod/Water Boots as temple items, Fire Shield, Big Hammer); ending party is storybook pages, not a 3D scene; boss bodies are simple primitives. Not store blockers.

## Checked and OK (no action)

- Old-save migration: `templePlan8` once-only migration with tests; new quest keys default to missing = not yet.
- Performance: new bosses/tower use the existing warden system; Onyx uses a haze sprite, not an extra real light.
- Debug UI: DevPanel only opens with F2/backquote (keyboard), not on iPad touch. `__gameTest` hooks are invisible.
- Bloodless/kid-friendly: all bosses tire out/flop; shadow monsters puff to smoke.

## Run log
- Run 254: blocker 1 (Dark Goggles) DONE — Night Grave chest `ngg`, auto-on in dark places, wider unseen path, HUD chip.
- Run 255: blocker 2 (Time Freezer) DONE — Clock Tower chest `spt`, C button, freezes monsters 4 s (bosses 2 s), stops the Far Tower timed lever.
- Run 256: blocker 3 (boss tip over the boss title on iPad) DONE — tip drops under the bar while a boss title is up.
- Run 257: blocker 4 (hidden dev wand) and the stale description DONE for the store build — `VITE_STORE_BUILD=1` removes wand, F2 panel, ?dev=1 cheats and the sign-in link (blocker 6 then needs no account deletion). The web build keeps them.
- Run 258: blocker 7 (duplicate-key console error in the Far Tower) DONE — duplicate pot ids in room 6.
- Run 259: blocker 5 (placeholder icon) DONE — new crystal-over-Far-Tower sunset icon (192/180/512/maskable in public/__grok, square no-alpha 1024 master in docs/appstore-icon-1024.png). Page description was fixed in Run 257.
- Run 406 (Dec 4 2026 night): blockers 9 and 10 DONE by Payton's decision (keep both gliders; keep hook in Reed Crypt and boomerang in Blue Lake). Blocker 8 in progress: see docs/qa-playthrough8.md.
- Run 406: blocker 8 DONE — real-input chain RESULT ok (28.9 min, 0 errors); bugs fixed on the way: TEACH_REACH_406, DASH_LAND_406, CLIMB_RESET_405. Gaps listed in docs/qa-playthrough8.md.
