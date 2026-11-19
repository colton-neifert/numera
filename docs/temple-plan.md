# 8-temple plan

**Status (run 254, 19 Nov 2026):** phases A and B are built — story order and gates, save migration (`src/game/templePlan.ts`), all 8 temple bosses (Runs 245-251), Far Tower high door + hook ring (Run 235), Far Tower inside (Run 252), Onyx, Pip at the top and the ending book (Run 253). Tools: Slingshot (Green Forest), Lantern + Bow (Sun Hollow), Swim Flippers + Boomerang (Blue Lake), Grappling Hook (Reed Crypt, not High Ridge — Payton's call), Bombs (Cinder Pit), Dark Goggles (Night Grave, Run 254). Still open: Time Freezer (Clock Tower), the secondary tools (Sun Mirror, Fishing Rod/Water Boots, Fire Shield, Big Hammer). App Store audit: `docs/appstore-ready.md`.

Payton, 14 Nov 2026: cut the 14-temple trail to about 8, done one after another, so the Far Tower in the middle of the Field has a reason you cannot walk in on day one. The door is high up; temple tools (especially the High Ridge grappling hook) are how you climb in. This document is the plan only. Do not change temple lists, doors, or saves until a later pass reviews this and migrates carefully.

## Order (Payton)

| # | Display name | Existing world id | Tools (Payton) | Boss (Payton) | Notes |
|---|---|---|---|---|---|
| 1 | Green Forest | `grove` | Slingshot | Giant mossy beetle | First temple. Bloodless bug, leafy and mossy, fits the dark woods. |
| 2 | Sun Hollow | `cavern` | Lantern (main), bow, sun mirror | Fire lion | Already the “dark mouth” / Sun Key place. Keep the warm first-light feel. Bloodless lion. |
| 3 | Blue Lake | `lake` | Swim flippers to dive deep (main), fishing rod, water boots | Giant crab | Sits next to Juniper’s lake and the dark woods. Bloodless crab. |
| 4 | Reed Crypt | `marsh` | Boomerang | Giant frog | Already in the game as Reed Crypt. Bloodless frog. |
| 5 | Cinder Pit | `crater` | Bombs (main), fire shield, big hammer | Rock giant | Already the fire / Waystone pit. Bloodless stone giant. |
| 6 | Night Grave | `grave` | Goggles to see in the dark | Silly skeleton king | Spooky but not too scary (Payton). Bloodless and a little funny. |
| 7 | High Ridge | `ridge` | Grappling hook | Mountain yeti | The hook is what reaches the Far Tower’s high door. Bloodless yeti. |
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


## Later Field story (Payton, not this pass)

Do not build these until a later reviewed pass. Run 214 starts the Dark Woods look; interiors and big set pieces come after.

### Pip’s hideout tree
A giant ancient tree with a door. Opens with a **secret knock pattern**. Inside: Pip’s journal, a drawing of the tower, his spare hat, snacks he left, a cozy bed, a rope ladder to a **lookout that can see the Far Tower**, and a secret tunnel to the crystal cave.

### Hidden crystal cave
Blue crystals, a big treasure chest, another Pip drawing, an underground waterfall, and **Sapphire**, Onyx’s baby (blue like the crystals). She **sleeps on the ground** and only floats when awake, with slow, big wing flaps (same rule as Onyx). When she wakes she gives a **dragon scale shield**. She comes to the ending party with Onyx.

### Mossy ruins / sunken library
A forgotten sunken library (nobody takes care of it). Half-buried mossy stone walls, broken shelves, stacks of old books. The books tell the history of Numeria; some float and glow; one hides a secret map. The light-the-stones puzzle glows **blue**. The first wizards made the magic crystal long ago. The secret map leads to a **giant treasure deep under the lake**.

### Lake treasure (after Blue Lake flippers)
A lever **behind a waterfall** drains or fills the lake (toggle). Juniper (blond braids and overalls, fishes at the lake) worries about her fish; they swim into a little safe pond while the lake is empty. Treasure: tons of rupees; a shiny magic sword that **freezes enemies for a moment**; a golden crown that **just looks fancy**; a first wizard’s staff that **heals you slowly**; and **Nightfall**, a big black two-handed sword that hits twice as hard but is heavy and slow like an axe.

### Look and sky (later art)
Sunsets orange and pink. Night sky: lots of twinkly stars and shooting stars. Keep the Far Tower as Payton loved it in run 213.

### Cutscenes (Payton wants lots)
Dialogue in cutscenes: **text bubbles** with funny little **procedural mumble** sounds (not full voice acting). All skippable, played-once save flags.
**First to make (after the woods ship):** Onyx swoops over Numera Field toward the Far Tower the first time you enter the Field. Existing saves that already visited the Field should still see it once (new flag, not “has been to the Field”). Onyx (black, purple glow, floats with slow big wing flaps) **roars really loud**, **breathes dark fire** (purple-black, bloodless) into the sky, then **lands on top of the Far Tower**.
Then, later: meeting Mossbeard (“Ah, I’ve been expecting you!”); Pip’s tree door / secret knock; Sapphire waking; draining the lake; each temple boss intro; the ending party (Onyx and Sapphire come).

### Opening (later)
The game starts with a **storybook intro** that tells the legend (the first wizards made the crystal; Onyx). The player is not told Pip is missing by an NPC — they **find Pip's note themselves**.
