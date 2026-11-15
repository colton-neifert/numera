# 8-temple plan (design only — no code in this pass)

Payton, 14 Nov 2026: cut the 14-temple trail to about 8, done one after another, so the Far Tower in the middle of the Field has a reason you cannot walk in on day one. The door is high up; temple tools (especially the High Ridge grappling hook) are how you climb in. This document is the plan only. Do not change temple lists, doors, or saves until a later pass reviews this and migrates carefully.

## Order (Payton)

| # | Display name | Existing world id | Tools (Payton) | Boss (Payton) | Notes |
|---|---|---|---|---|---|
| 1 | Green Forest | `grove` | Slingshot | Giant mossy beetle | First temple. Bloodless bug, leafy and mossy, fits the dark woods. |
| 2 | Sun Hollow | `cavern` | Lantern, bow, sun mirror | — | Already the “dark mouth” / Sun Key place. Keep the warm first-light feel. |
| 3 | Blue Lake | `lake` | Swim flippers, fishing rod, water boots | Giant crab | Sits next to Juniper’s lake and the dark woods. Bloodless crab. |
| 4 | Reed Crypt | `marsh` | Boomerang | — | Already in the game as Reed Crypt. |
| 5 | Cinder Pit | `crater` | Bombs, fire shield, big hammer | — | Already the fire / Waystone pit. |
| 6 | Night Grave | `grave` | Goggles to see in the dark | — | Spooky but not too scary (Payton). |
| 7 | High Ridge | `ridge` | Grappling hook | — | The hook is what reaches the Far Tower’s high door. |
| 8 | Clock Tower | `spire` | A tool that freezes time | Giant robot owl | Hardest, right before the Far Tower. Bloodless clockwork owl, not a Nintendo owl. |

Then: **the Far Tower** (not a current `WorldId`). High door; floors with push-block, light-mirror, math-lock, and timed-switch puzzles; shadow bats, wolves, and knights (bloodless). Final boss **Onyx**: a huge shadow dragon, black with a purple glow, dark fire, flies and swoops, deep rumbly roar. You beat Onyx with tools from every temple, and Pip helps. Pip at the top says “I knew you’d come!”

The strange light Pip saw is a **magic crystal** Onyx guards. Dark magic from the crystal made Onyx mean. Taking the crystal: Onyx turns good (stays black, glow turns gold), lights up Numeria, and grants a **big leaf glider** you can use anywhere when you jump. After that, you can ride Onyx, Onyx guards the village, and Onyx comes to the party.

Dropped (Payton asked to drop Crown Cave and The Last Hall; the other four were picked so the list is 8):

| Display name | World id | Why it drops |
|---|---|---|
| Sand Land | `waste` | Does not fit the new woods / lake / tower trail |
| The Castle | `keep` | Castle stay as a Field landmark, not a required temple |
| Glass Swamp | `fen` | Dropped to reach eight |
| Thunder Hollow | `hollow` | Dropped to reach eight |
| Crown Cave | `vault` | Payton: drop. Today this step also says you found Pip — that ending must move to the Far Tower, not vanish |
| The Last Hall | `echo` | Payton: drop |

The Field **Arena** (`arena`) is not a story temple and is unchanged.

## How it works now (what we must not break blindly)

- 14 `RESCUE_STEPS` in `src/game/rescue.ts`, one per temple world. The last step is `vault` (“You found Pip at the top of the Far Tower!”).
- Saves store `worldsCleared: WorldId[]`, plus per-temple pickup quests (`pickupKey(world)`), `openedChests`, `heartsFrom`, and item flags (`hasSling`, `hasBow`, `hasBombs`, `hasBoom`, `hasLantern`, `hasWaterSuit`, relics, gems, etc.).
- `WorldId` in `src/game/types.ts` and `WORLD_META` in `src/game/content.ts` name every temple. Field mouths live in `src/game/world3d/village.tsx` (`TEMPLE_GATES`, `ARC_MOUTHS`, `SECRET_MOUTHS`).
- Today you can visit temples in any order. Payton now wants them **one after another**.
- Current tools do not match the new list 1:1 (Green Forest currently gives the Leaf Compass, Clock Tower the Clock Gear, Night Grave a hat clue, Sand Land the Sand Goggles, etc.). Story items (Pip’s scarf, notes, drawings, hat) must not be lost; they can move to new clue spots (including Pip’s hideout in the woods) in a later pass.

## Save migration (no lost progress)

Do this in `load` / `enterSavedPlace` (and any title Continue path), once, behind a version flag such as `quests.templePlan8 === 1` so it never runs twice.

1. **Keep every WorldId in the type union and in `WORLD_META`.** Deleting `waste` / `keep` / `fen` / `hollow` / `vault` / `echo` would crash old saves. Retired worlds stay loadable as quiet stubs (or a short “this path is still” room) so a save sitting inside one can exit to the Field.
2. **Never take items, rupees, hearts, or ammo away.** If a flag is true, it stays true. If a dropped temple granted a tool we are retiring as a *requirement*, the player still keeps the item if they have it.
3. **Credit kept temples they already finished.** A save with `grove` (or `cavern`, `lake`, …) in `worldsCleared` still has that temple cleared after the cut.
4. **Credit dropped temples without forcing them to replay eight from zero.** If `worldsCleared` (or the matching pickup quest) includes any dropped id (`waste`, `keep`, `fen`, `hollow`, `vault`, `echo`), count each dropped clear as one step of story credit. Unlock the 8-temple sequence up to `min(8, number of kept clears + number of dropped clears)` so someone who beat 11 old temples is not sent back to temple 1. Do not mark unvisited kept temples as *explored rooms* they never walked — only unlock the door / order gate and keep their real clears.
5. **Pip already found.** If `vault` is cleared or the vault pickup is flagged, set a new `quests.foundPip` / `quests.onyx` (name TBD) so the ending is not lost, and do not require Crown Cave. Hub “Find Pip” should already show him found.
6. **Order gate for new play.** New games unlock Green Forest first; each next door opens after the previous clear (or after migration has unlocked that far). Old saves that already wandered into a later kept temple keep that clear and may enter any temple at or before their highest unlocked index.
7. **Retire Field doors gently.** Dropped mouths stay in the world at first as stone doors that open into a stub or a “the path here has gone still” line, then can be visually retired in a later art pass. Do not leave a hard crash or a void warp.
8. **New flags are additive:** grappling hook, time-freeze tool, sun mirror, flippers, water boots, fishing rod, fire shield, hammer, dark-vision goggles, leaf glider, Onyx-good / gold glow, crystal. Missing on old saves means “not yet found,” not an error.

## Code that will have to change (later pass, not now)

- `src/game/rescue.ts` — rewrite `RESCUE_STEPS` to the 8 + Far Tower ending; keep a map of old ids for migration and tests.
- `src/game/story.ts`, `src/game/screens/HubScreen.tsx` — goal text, Find Pip panel, temple count (“8 of 8”).
- `src/game/store.ts` — load migration, new item flags, maybe `templeOrder` unlock helper. Persist the version flag.
- `src/game/types.ts` / `src/game/content.ts` — keep dropped ids; add Far Tower as a world or a Field interior later.
- `src/game/world3d/village.tsx` — door labels, which mouths are open, order hints.
- `src/game/dialogue.ts` — Cora, Orrin, and any “14 temples / Crown Cave / Last Hall” lines.
- `scripts/rescue.test.mjs` and any door / pickup QA scripts.
- Later systems, not this design pass: Far Tower interior, Onyx fight, leaf glider, High Ridge hook used on the high door, new bosses, Pip’s hideout and mossy ruins.

## What this pass must not do

- Do not shrink `RESCUE_STEPS`, `WorldId`, or Field doors in this commit.
- Do not rename world ids (`grove` stays Green Forest, and so on).
- Do not wipe `worldsCleared` or story items in anyone’s save.
