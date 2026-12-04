# Brief 18 (Payton, Oct 26 2026) — tracking

## Queued now (quick wins, after the battle and control bugs)
1. **Exploration camera**: a little above and behind the hero, tilted moderately down (not head height, not top-down),
   hero in the lower middle of the screen, smooth follow. Tune it in the running game. Special cameras stay as they are.
2. **Interiors**: inside an enterable building, smoothly fade or hide the roof and any wall between camera and hero;
   restore on exit. One reusable system for every house; no flicker at the door.
3. **Leapfrog minigame**: a boy invites you; controls hide; both move into place; the camera frames both; JUMP makes
   the hero vault the boy on a scripted arc; they swap roles about 3 times, celebrate, and the first win gives a small
   reward. Cancel restores the controls safely.

## Also queued (earlier in the same day)
- OoT-style chests: big (both hands, light beams, hop, item overhead, short fanfare cutscene), small (kick open, item
  overhead, jingle, item label), appearing chests (light circles, chest materializes) for NPC rewards.
- Minigame framework with temporary controls: waterfall dive (gems, air timer, extra-air upgrade), horse jumps
  (auto-jump fences unless too tall, a jump course), the skipping girl and similar challenges moved onto it,
  shield sledding on snowy slopes (auto-start downhill with the shield, steerable, snow spray) with a bowling-pin hill
  (fee, knock all pins, win a new weapon).

## Later (not now)
- New weapons.
- More kid games.
- Boat workshop and the lake.
- Surf island and the rental house.

## Run 154 status (Oct 26, 8:20 PM CDT)
- Live: chests 02d2ea6, camera + dollhouse 6d28c34, leapfrog f941c0d, minigame framework + horse jump course c2fe88c, story fix 0023e85.
- Scope (Payton): new weapons cut to 5; Crystal Hammer and Windcutter (wind slash hits far foes) picked. Smaller boat lake, simple fishing.
  Main game ships first; surf island, boat contest and weapons come later as monthly updates, each with a What's New screen.
- In progress, NOT committed (working tree): FIELD2, the bigger Oakstead Field (ellipse 300x400 m, plateau, hollows, paths, 4 gates,
  paddock, course moved inside, fieldSpots.tsx). Gate QA: "meadow out" failed and needs fixing before commit.
- Queue: FIELD2 -> field wall seam fix -> flute sustain + test kit -> dad battle army/audio/punch -> rock holes and grottos/Reviver
  -> waterfall dive -> shield sledding with bowling pins.

### Run 154 stop point (FIELD2, deployed 2026-10-26 21:01 CDT)
- Shipped: test kit audit + flute sustain (3609bd3); bigger Oakstead Field + brown-wall fix (this commit).
- Field: ellipse rx172 x rz60 centred (0,88) across the valley floor (the ridge wall caps it north at z~150; the
  first 300x400 draft ran through the ridge rock and the ridge collider threw the hero back — that was the
  "meadow out" failure). West plateau (h12) with lookout cairn, 3 hollows (standing stones in one), paddock, the jump
  course at z60, paths. Gates: village S, meadow E, high NE (a 0.654, on the NE road), north (pi/2, on the north road).
  qa-field-gates: 16/16 walk+ride ok. Horse rides the plateau slope 3.6 -> 15.3 m without stopping.
- Brown wall: moundLift's 9 m house-pad ease cut the swells into 7-11 m banks along the village's north edge; ease now
  max(9, 3.2*height). Steep (>45deg) cells in x-90..90, z-70..30: 246 -> 51 (left ones are the east brook banks).
  Payton's "hero at far left" was not reproduced (no HUD in his shot; likely a cut-scene cam) — open.
- Next: dad battle (battle2-sheet.png), rock holes, waterfall dive, sledding.

### Run 154 stop point (BATTLE2)
- Dad battle redo committed. Crowd is articulated and varied (faces, hair, beards, helmets). Feet move with distance, so no walking in place. Lizards and wolves, clash cycles, 7% tucked Fang backflips (fangFlip.ts, also used in-game).
- CHARGE roar: 4.65 s, 14 layers, low-pass 2400 Hz plus a lead take. Scribe transcribes it as "Charge! Charge!" (the 1400 Hz version came back empty).
- Positional hiss/growl, plus a battle-bed loop.
- Ending: strike, fall, lunge, wind-up, IK arm punch, then cut to black.
- Sheet: screenshots/run154/battle2-sheet.png. Next up: rock holes / grottos / Reviver.

### Run 155 stop point (GROTTO)
- Rocks: plain rocks are now plain (any rock can still be bombed). The 6 hiding rocks each show one tell: a crack, an off colour with a moss cap, or a ring of small stones.
- A bombed hiding rock leaves a pitch-black hole. Stepping in plays a whoosh and a fade, and he drops from the ceiling shaft and lands hard.
- Cave kinds by hole index: 0 and 3 pile (coins and hearts to the ceiling; spills on touch for 50/35 coins and full hearts, quest gp:), 2 and 4 empty (echo), 1 and 5 wall (off-colour cracked plug, opened by a real bomb, quest gw:). Behind wall 1 is a Reviver, behind wall 5 the old hr: heart container.
- Reviver: touch it to refill every heart (it comes back each visit), or swing the bottle to catch it (bottleIn 4). A bottled Reviver revives like the bottled heart.
- QA: screenshots/_r155grotto.mjs passes (pile coins +50, bomb opens the wall, bottled 4, revived to full). Sheet: screenshots/run155/grotto-sheet.png.
- Next: waterfall gem dive, then sledding.

### Run 155 stop point (GEM DIVE)
- A diver stands on the waterfall pond's bank at DIVER (POND + (1.5, -10.6)). Talk to him (prompt "Gem dive · 10 coins"). He takes 10 coins and throws 6 gems (1+1+5+5+5+10 = 27 coins) onto the deep bed (pondU > 0.66). Each gem has a coloured ring on the surface.
- Hold F to dive: a gem within 1.35 m while under is collected. You get 45 s; the HUD shows gems, time and air.
- Getting all 6 the first time sets quest extraAir, which raises breath from 20 to 32 s (relics.stepBreath max param).
- Leaving the pond area or pressing Stop ends the game.
- QA: screenshots/_r155dive.mjs (fee paid, 6/6, extraAir 1, air refills to 32). Sheet: screenshots/run155/dive-sheet.png.
- Next: shield sledding with the bowling-pin hill.

### Run 155 stop point (SLED HILL)
- A snowy rock mound with a tunnel mouth at SLED_GATE (140,70), on the east side of Oakstead Field, leads to the realm "sled" at (4400,4400). Its ground comes from sledShape.ts, hooked into fieldHeight inside inSledZone.
- Run layout: top pad (44 m), an eased slope over 110 m, then the run-out. Exit tunnel at SLED_END.
- Stepping onto the lip with a shield starts the sled (live.sled, in the freeze list like leapfrog). He steers left/right, the banks push back toward the middle, snow sprays behind, and bumps throw small hops.
- Pin keeper at the top: "Pin hill · 10 coins". Paying racks 10 pins at TOP+132. Pins tumble and knock each other over. All 10 the first time pays 50 coins (quest sledPins); after that 15 coins.
- The weapon prize slot is not wired: Crystal Hammer and Windcutter don't exist yet. Give the weapon on sledPins when one is built.
- QA: screenshots/_r155sled.mjs (in, paid, sled 13.7 m/s top speed, 10/10 strike, +50). The exit tunnel back to the field is not yet tested by a script. qa-field-gates RESULT ok.
- Sheet: screenshots/run155/sled-sheet.png.
- Sled exit tunnel tested: screenshots/_r155sledexit.mjs walks in on foot, walks out the bottom tunnel to (135.8,70) facing west, then walks 19 m freely. RESULT ok. No code change.

## Run 155 — Jail quest, Magic Meter, Fire Ring
- The jail is a realm at (5200,5200), with its gate at (150,110). Inside are 5 cells with ninjas (they block 75% of hits, do a leap slam and vanish in smoke) and 4 patrolling guards. If a guard catches you, you go to the lockup; bomb the cracked wall (or hit it with the sword 3×) and crawl through the tunnel.
- Reward: quests.magic plus skill_fire. The meter refills over 40 s; the Fire Ring goes on a C slot. The `teachSkill(id)` hook in skills.ts is for future teachers. Both are in the test kit.
- QA: screenshots/_r155jail.mjs and _r155ninja.mjs; sheet at run155/jail-sheet.png.
- Next: forest areas and the invisible-wall audit → garden anger → backpack.

## Run 156 — Location label for realms
- The top-left panel shows the realm name (for example "The Stockade") whenever you are in an off-map realm. Above it, the world name moves to the small line.

## Run 156 — Deepwood glades + invisible-wall audit
- The labels follow the area you are in. Grottos are named "Hidden Grotto". Moves within one realm, like the jail lockup and the crawl, keep that realm's name.
- Deepwood (realm "deepwood", at 6000,6000) is reached by a new hollow log through the home wood's south wall. Mossy Hollow has 6 heart mushrooms: touch one when hurt to get +1 heart. They grow back every time you come in. It also has ferns, a fallen tree and a log north to Owl Glade. Owl Glade has a stone-rimmed pool, a stone owl and a stump chest worth 30 coins (quest dw_chest).
- Both glades are walled by 3 rows of trunks plus boulders. The hero stops at the boulders, so no wall is invisible, and the camera stays inside the glade. Isolate now hides the other glade.
- QA: screenshots/_r156deep.mjs passes (enter, mushroom heals 20→24, wall stops at r16.2, owl, chest +30, back home). Sheet: run156/deep-sheet.png.
- Wall audit tool: screenshots/_r156walls.mjs uses a dev-only window.__collide. It flood-fills the reachable field on a 6 m grid (3922 points), tries 8 moves at each, and ray-checks for visible solids. Result: 319 blocked-unseen probes in 53 clusters (run156/walls/candidates.json). The top 12 were screenshotted (_r156wallshots.mjs). Nearly all are next to big tree trunks, so probably the ray check missing instanced trunks, not real walls. One possible real one is on the Oakstead path at (6,-60), heading north-east. Not fixed yet; next step is to log which collider stops each probe.

## Run 156b — Invisible-wall audit, finished
- The probe now logs which collider stopped each move (dev-only colTrace/villageTrace via window.__collide). It flood-fills the reachable field on a 6 m grid (3922 points).
- Real invisible walls fixed:
  1. Village fences. Collision for 27 fence runs (yards, paddock, farm, plus the (6,-60) NE spot, which is the old home-yard fence) but no fence art is mounted (MeadowFences is unused). A raycast sweep (_r156fences.mjs) found none of them drawn, so the fences are no longer solid and can't be stood on (FENCES_DRAWN = false; set it to true if fence art comes back).
  2. Oakstead Field ring. The stop line is smooth (R+1.9 inside, R+12.4 outside) but the trunks are jittered with gaps, so you stopped short in open air. An undergrowth hedge of bushes plus the odd boulder now stands on both stop lines (gates left open).
- Re-probe: v:fence 0 (was 7 clusters). Left over: "ring" hits are spots inside the tree band, reachable only by the probe. "h" (houses) and "pal" (palisade) were checked by eye: real walls, just missed by the probe's rays. Files: run156/walls/candidates-after.json, run156/walls-sheet.png.

## Run 156c — Garden anger
- gardenAnger.ts holds a plot registry (registerPlot), so other gardens can join. The farm rows belong to Bramble and Holt.
- Landing a jump in the rows flattens the crops within 1.25 m. The nearest owner yells (3 rising levels of lines), turns mad and chases using the existing npcMad chase (shoves the air, no damage).
- Running through the rows flattens what you touch: the first time gives a hint, and after 5 flattened crops he gets mad.
- He calms after 18–30 s of real time. Crops regrow over 40 s.
- QA: screenshots/_r156garden.mjs (jump → mad 5 and a yell, calm → 0). Sheet: run156/garden-sheet.png.

## Run 156d — Backpack box + farm rows
- Farm crop rows moved 3.8 m east, off the farmhouse's east wall (the plot follows).
- Backpack: on the left, your hero in what he has on now (PackHero, a read-only canvas). Drag to spin him and he keeps turning with momentum. A heart row underneath fills as you eat. On the right, a see-through glass prism with 3 pages (Food / Weapons & tools / Clothes). Swipe on it or tap a tab and it turns 120°. Arrow keys follow the picked item to its page.
- Food tiles show the hearts they fill (+1, +2, All). Eating shows the food in his hand shrinking away, "+1 ♥", and the hearts filling.
- New "Hero's Tunic" entry on the Clothes page.
- Equip/Use/sound panel unchanged. QA: screenshots/_r156pack.mjs (apple 20→24 hp). Sheet: run156/pack-sheet.png.
- Not done yet: bananas, flowers, cooked foods beyond fish; taking the shirt off and NPCs reacting.

## Run 156e — Heart hunt cleanup + farm plot on the ground
- Hearts come only from the pink heart grass (longGrass, Run 152) and from small rocks you lift and throw (breakables). Run 152 missed two places where hearts still dropped: sword-mown lawn (lush/grass.tsx, 22% of drops were hearts) and the cuttable tufts in meadowArt (40% of drops). Both now give coins only. Enemy drops are unchanged.
- Farm dirt plot is now a 14x10 grid that follows heightAt (it was a flat sheet hanging out over the slope); crops sit on the ground too.
- QA: _r156hearts.mjs slashes 120 times in a plain field and gets 0 hearts, but also 0 coins, so the probe's slash didn't really mow grass there. The fix is a code-level constant. Plot shot: run156/farm-plot.png.
- Stopped 1:10 AM CT. Next: bananas, flowers and cooked foods for the pack; taking the shirt off and NPC reactions; mouths that move when NPCs talk.

## Run 157 — Backpack food: bananas, flowers, cooked foods, heart mushrooms
- New foods live in one save map, `pantry` (src/game/pantry.ts): Banana (+1 heart), Sweet Flower (+½), and cooked Baked Apple (+2), Roast Banana (+2), Mushroom Skewer (+3), Flower Tea (+1½). Apples, mushrooms, fish and cooked fish keep their old fields. Old saves load with an empty pantry (normPantry in the persist merge and both slot loads). Slot saves now also keep fish and cooked fish, which they used to drop.
- World (pantryPlay.tsx): 3 banana plants (2 in the home wood, 1 by Oakstead's fire pit). "Pick bananas · F" gives 2 and they grow back in 90 s. 3 sweet-flower clumps (2 home wood, 1 village); "Pick flower · F" gives 1 and it grows back in 60 s. Home-wood spots were probed clear of trunks, the great oak, the home tree, both logs and the spawn.
- 2 cook fires (pot on a tripod, always lit): one in the home wood's east side, one beside Oakstead's fire pit. "Cook · F" opens the Cook fire panel. Every raw food you carry gets a big button showing what it becomes and its hearts (Fish → Cooked Fish +2, Apple → Baked Apple +2, Heart Mushroom → Mushroom Skewer +3, Banana → Roast Banana +2, Sweet Flower → Flower Tea +1½). Walking away closes it. The old cookFish was never wired to anything, so this is the first real cooking.
- Backpack Food page shows each new food with its art and its hearts (+½, +1½ work). Use eats it with the hand and heart animation.
- Deepwood heart mushrooms: with full hearts, touching one now puts it in the backpack (it was "leave it for later").
- NPC mouths (3475ba2) were already shipped; not changed here.
- Dev only: clampForestCam is skipped while a QA shotCam is set (QA cameras inside the home wood were being pulled back).
- QA: screenshots/_r157pantry.mjs RESULT ok (bananas 2, flower 1, cook panel, all 5 cooks, skewer +12 hp, banana +4, tea +6, full-hearts mushroom into the pack, 0 console errors). _r156pack.mjs still passes (apple 20→24). Sheet: run157/pantry-sheet.png. Payton pictures: run157/payton/.
- Next: taking the shirt off from the Clothes page with NPCs reacting.

## Run 404 (night block, Thu Dec 3 ~8:30 PM CT) — STATUS: queue check, no code
- brief18's "Next: taking the shirt off from the Clothes page with NPCs reacting" is stale: it shipped in Run 161 (90ca694f SHIRT_OFF, QA screenshots/_r161shirt.mjs). Real latest work is Run 403 (docs/STATUS.md tail).
- Queue empty of safe items: Run 403 said the backlog needs a fresh brief. All Nov 26 Payton asks shipped; App Store audit blockers 1-7 done. Open: #8 full real-input 8-temple playthrough (qa-playthrough8.mjs has uncommitted edits from another worker, left alone), #9/#10 are Payton's calls. Malverak boss/ending NOT built (needs Colton's own approval).
- No features built, no deploy, no Payton screenshots this block (nothing to photograph). Not pushed.
