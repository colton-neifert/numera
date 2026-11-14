## Run 211 (day, Nov 14 ~6:00 PM CT)
- Far Tower moved from the NE ridge (164, 154) to the middle of Numera Field at (-40, -24), west of the keep road, clear of paths, village, NPCs, temple doors and the three caches. Still a landmark only (not enterable; no boss fight). Aura tinted a faint purple (Payton: the dragon is black with a purple glow). Orrin faces the new spot; Cora and Orrin, the opening, Pip's note/drawing, and the Sand Goggles line now say the tower is in the middle of the Field. Pip is described with red hair, freckles and a red scarf. The hub "Pip's Red Scarf" chip is red. Cache mounds are darker/taller with a stick, a red cloth scrap and a brighter sparkle. Flower stems are thinner. Clover (default horse name was Rowan) is white with black spots; existing saved horse names are unchanged.
- Shots viewed: screenshots/run211/tower-from-start.jpg, tower-wide.jpg, mound-close.jpg, hub-scarf.png, flowers-close.jpg, clover-coat.jpg. Honest: tower-near crops the tip; aura is a large purple oval up close; stems still a bit dark/spindly; spots are visible at mid-distance but not huge. tsc clean, npm 445/445. Hero mesh not touched. Not pushed.
- Next build: horse races. Host is Maple, a cowgirl rancher (original name, modest outfit). The hero's horse is Clover (white with black spots; happy neigh when called). Two modes: race the clock, and race another rider. Track runs through the Field flower carpets, with jumps over logs and small streams (iPad touch jump must work). Reuse/extend the existing HorseCourse jump course if it still fits. First prizes: rupees and a heart piece for a good time. Later prize gear: faster boots, a bigger shield, a new tunic color, a fancy saddle for Clover; also Pip clues. iPad-friendly: simple ring/checkpoint gates, no heavy physics.
- Later queue (do not build in this pass): village look next (cozy cottages with flower gardens, chickens, people playing tag / shopping / farm chores / fishing, day-night). After Pip is saved: a village party with fireworks, a feast, music and lanterns, and everyone you met. Far Tower interior later: puzzles on each floor (push blocks, light mirrors, math number locks, timed switches) and shadow monsters (bats, wolves, knights); Pip at the top says "I knew you'd come!" Fishing later: biggest fish, collect every kind, one secret legendary rainbow glowing fish. Secret caves later: glowing crystals, underground waterfalls, Pip's drawings, treasure; found by bombing cracked walls, behind waterfalls, or under bushes you cut. Hero name: let the player type it at the start (must stay save-safe; do not rush this).

## Run 210 (day, Nov 14 ~4:40 PM CT)
- Field fill after run209 looked too empty (tiny deer/rabbits, small flower patches). Wider instanced flower carpets in several colors (two meshes, iPad-safe). Deer scale 1.05 → 1.5; rabbits already bumped a little. Orrin moved to an open east-Field spot (128, 8) facing the Far Tower. Far Tower landmark on the NE ridge (164, 154), ~70 m original dark spire with a faint shadowy aura; no boss fight; kept off the Lizard Jail gate at 150, 110. Three walk-up buried mounds (not boxes) use payOnce + secretFound: field-cache-east/west/south (15/12/20 rupees). Hero mesh not touched.
- Shots viewed: screenshots/run210/carpets-wide.jpg (clearly fuller), deer-west.jpg (deer readable next to the hero), orrin-tower.jpg, tower-horizon.jpg, field-sunset.jpg, tower-near.jpg (clean silhouette, no loose ribs). Honest: carpets-close.jpg stems still chunky/dark; cache mounds are small; the aura is visible as a soft oval.
- tsc clean, npm 445/445. Field to be deployed (story already live). Not pushed. Mini games still queued.


## Run 209 (day, Nov 14 ~4:15 PM CT)
- Payton's story is in (keep the name Pip): Pip went exploring alone and did not come back. He is stuck at the top of the Far Tower, guarded by a huge shadow dragon (story/hub text only; no boss fight this run). Each of the 14 temples still gives one clue, key or tool. Clues now include Pip's notes, drawings, hat and scarf, and the trail points at the Far Tower, not Crown Cave as the end. Opening, hub Find Pip panel, temple entrance hints, and the last story card all say this. Village kid stays Posy. Market button said "Talk to Pip" (stall is Tumble) — now "Talk to Tumble".
- Shots (viewed): screenshots/run209/hub-start.png, hub-mid.png (scarf, drawing, Sun Key chips), opening-pip.png (text card on black; this beat has no still picture, same as before). tsc clean, npm 445/445. Story/text only to be deployed; no hero mesh change.
- Queued for later Field work (not this commit): golden sunset grade + colorful flower patches; deer and rabbits; traveling shopkeeper, farmer, lost explorer, someone who saw Pip; mini games (horse races, target practice, fishing, treasure digging); secret caves, buried chests, grottos. A Far Tower landmark on the Field is a nice-to-have.
- Field start (NOT deployed): warmer golden daytime grade on the meadow (night and the real dusk sunset band kept). Colorful flower patches with cupped heads (no open-ground grass added; existing LongGrass cones in open field were left as-is). A second deer on the west Field; three rabbits hop near the east deer (walk-up does not spook them). Four Field NPCs: Kettle (traveling shopkeeper on the east road), Barley (farmer, west Field), Orrin (lost explorer, a bit cramped at a cliff by the water), Cora (saw Pip: red scarf, exploring alone, pointed at a far tower).
- Field shots viewed: screenshots/run209/field/field-gold2.jpg, field-sunset.jpg, flowers2.jpg (a modest patch, stems still a bit stick-like), deer-rabbits.jpg, west-deer.jpg, kettle2.jpg, cora2.jpg, barley2.jpg, orrin2.jpg. First Kettle spot was in the brook and first Cora cam was inside a wall — both moved. No Far Tower landmark yet.
- Queued later: mini games (horse races, target practice, fishing, treasure digging); secret caves, buried chests, grottos; Far Tower landmark and shadow-dragon boss fight; denser flower carpets.
- Open: Payton eye on the new story text and Field start; flower patches could be fuller; Orrin's cliff-side spot is tight; no boss fight yet.


## Run 199 (day, Nov 13 ~11:20 AM CT)
- Run 202: village kid NPC renamed Pip -> Posy (dialogue.ts speaker/name, speech.ts voice, mail.ts, mailAi.ts, house name); market stall now "Tumble’s stall". Npc id stays "pip" internally. Pip = rescue friend only. Shots run202: grave/ridge starts fine; 12 hub signposts (run202/signs/sheet.jpg) are small wooden posts with arrow board, no overhead sign; several shots have the camera inside cliff rock (ne fully dark) - harness camera, not game. Open: Pip real name, Payton review.
- Door round-trips (scripts/door-roundtrip.mjs): grave, waste, echo, spire, fen all enter + exit in front of their own door (dist 0.0-0.1). A batch run once put fen's exit at the spawn (dist 88) but fen alone passes: harness state carry-over, not reproduced. Shots run199/doors (all 5 doors: dressed stone doorway in crag, torches, fine).
- Idle sword (actors.tsx): relaxed carry, tip angled down along the leg (x=0.4); ready grip 1.15 kept for charge/swing/spin/lock/shield. Shots run199/sword/sheet.jpg. Note: HMR needs ~8 s before a close-up shot or it shows the old pose.
- Rescue story: wording now "Pip got lost far away" (rescue.ts, story.ts: no more captured/cage/dark magic). story-pickup-qa.mjs: all 14 temple pickups register (vault needs the third arc cleared; script now sets it). Fixed StoryPickup not resetting between temples (key={worldId}). Hub "Find Pip" panel shows goal + found items (run199/hub-findpip.png).
- Moss/look: reviewed 6 Field views (scripts/field-look-shot.mjs, run199/look/sheet.jpg): moss only on cliffs/rocks, none on houses/signs; no change made.
- Not pushed/deployed (auto-deploy paused); LIVE unchanged. Open: Pip's name; Payton eye on doors/sword/moss; dialogue.ts nora tale still jokes "Pip sold chalk to the Fallen King" (different Pip NPC).

## Run 197-198 (day, Nov 13 ~10:30 AM CT)
- e5e1ef91/15f7044d hero close-ups reviewed (run197/hero-sheet, sword/sheet): tunic even, buckle seated, arms relaxed, shield on left forearm, sword right hand, run leans forward. OK. Minor: idle sword hangs pointing forward/flat.
- 5b95d2de: Field temple doors (ARC/SECRET mouths) are dressed-stone doorways in cliff-tan crags facing the Field centre; posts solid; exit warps out in front of the same door. scripts/door-roundtrip.mjs: lake, grove, hollow, vault, ridge enter+exit OK. Shots run198/doors. Strays (feet-*.png, --part) moved to run198/misc.
- Not pushed/deployed; LIVE unchanged. Open: Pip's name; Payton eye on doors/moss.

## Run 196 (night, Nov 13 ~1:30 AM CT)
- c4958965: bushes/boulders kept 16 m off Field exit signposts (lake blob gone). cbecb06e: hollow-exit stone lighter, floating dark slab in gap removed (nw/south). The earlier "too dark" nw shot was a bad camera (looked at the pier); from the side the sign reads fine (DIST=8 SIDE=-7 CAMY=2.2). Lake sign is now partly behind a tree trunk from the straight-on view.
- Waystone cave mouth re-shot (run196/waystone-cave-front.jpg): blends into the cliff, timber frame, dark opening: OK.
- Temple starts reviewed (run196/temples-a/b.jpg, scripts/temple-entry-shot.mjs): all 14 worlds render; grave and ridge look plain/flat. Not reviewed: the outdoor doors to them on the Field. Nothing pushed/deployed.

## Run 194-195 (night, Nov 13 ~12:40 AM CT)
- b3bc3748: tighter exit lintel + darker brick arch stone; shots run194/195 for all 12 Field exit signposts: all signs upright, arrow-shaped, beside opening. Open: `lake` exit has big green blob (bush/rock?) near the sign, `nw` exit view is very dark/occluded. Pip's name still pending. Nothing pushed/deployed.

## Run 200 (night, Nov 13 ~8:30 PM CT)
- Hero close-up re-shoot at HEAD 33b6de60 (screenshots/run200/hero-sheet.jpg; idle front/q34/back, run q34/right): tunic even, belt/buckle seated, arms relaxed, shield on back, run leans forward. No code change needed.
- Temple starts (run196 sheets) re-viewed: all render; grave (dark navy) and ridge still the plainest. No change made this block.
- Not pushed/deployed. Open: Pip's name; Payton eye on hero/doors/moss; grave/ridge entrance polish; nora "Pip sold chalk" name clash.

## Run 201 (night, Nov 13 ~8:50 PM CT)
- Re-checked run200 hero sheet: tunic even, buckle seated, arms relaxed, run leans forward. OK, no change.
- nora tale no longer says "Pip sold chalk" (that clashed with the rescue friend and the village kid Pip) -> "A peddler sold chalk...". Note: village kid NPC "Pip" (dialogue.ts ~322) still shares the name with the rescue friend placeholder; resolves when Payton names the friend.
- tsc clean, npm 437/437. Not pushed/deployed. Open: Pip's name; grave/ridge entrance polish; Payton eye on hero/doors/moss.

## Run 203 (night, Nov 13 ~9:25 PM CT)
- Shot scripts fixed: hub-sign-shot.mjs and arch-door-shot.mjs read DIST/SIDE/CAMY inside the browser (never took effect); now passed as args. hub-sign-shot also raycasts sign->camera and pulls the camera in front of rock; default chrome path. Shots run203/signs (12 signs, sheet.jpg), run203/near (DIST=5 SIDE=-3 CAMY=1.8), run203/doors (10 Field doors).
- Signs: all small wooden arrow-boards on one post, grass at base, no overhead sign. Big cliff lintel fills the top of frames (the exit arch itself, not a clip). nw close shot shows the hero body at the camera, not a game bug.
- Doors: 8 arc temples = dressed-stone doorway in crag + torches, fine. grove/ridge are the optional "secret" rock mouths (dark hole, rocks, drips) - intentionally plainer. Echo door sits next to a big tree (SIDE=6 shot ok).
- Story: story-pickup-qa all 14 temples register 1 pickup (vault passes alone; in a batch it said "no spot" after hp 1). rescue.ts text per temple verified (clue/key/tool, 14 steps ending with finding Pip).
- tsc clean, npm 437/437. Not pushed/deployed.

## Run 204 (night, Nov 13 ~9:50 PM CT)
- Optional grove/ridge Field caves were a floating rubble ring around a black disc; now the same dressed-stone doorway in a crag as the other 8 (village.tsx: SECRET_MOUTHS use GateArch, muted color; old SecretMouth now unused). door-roundtrip grove,ridge: enter + exit at the door (dist 0.0/0.1). Shots run204/secret(old), secret2(new).
- All 14 temple starts re-shot (run204/sheet.jpg): all render, none dark/broken; hero relaxed. Grave is deliberately a dim night crypt.
- tsc clean, npm 437/437. Not pushed/deployed. Open: Pip's name; Payton eye on doors/hero/moss; secret-cave light beam may be too visible.

## Run 205 (night, Nov 13 ~10:15 PM CT)
- 027b5419 Foe habitat (field.ts): meadow foes 74 -> 67 (MEADOW_RETIRED e5/e11/e14/e20 = third of each ruin/wood/pond/east-wood trio, e7 glyphite that spawned in the river, e48 umbral among the village-edge timesprouts, e17 third village-edge timesprout; ids stay free so saves are fine). Trios spread (e9, e10, e13, e19 moved; e8 forestfang moved off the glyphite). scripts/foe-habitat-audit.mjs (+ foe-habitat.test.mjs): 0 land foes in water, water foes (driplet/aqua/waterfang) within 40 m of water, 0 clumps (3 within 40 m), 0 mixed species within 40 m. Plain-node loader for the game's .ts: scripts/_tsregister.mjs. Dungeon foes unchanged (each temple already one themed set). waterfang e62 sits at the far EAST_LAKE (5066,-2570), unreachable, left.
- 74c25e4d Secret caves (grove, ridge): GateArch `secret` prop = no beacon beam, no door light, no lit torches, dim keystone; unused SecretMouth removed. Shots run205/secret (grove quiet; lake still has beam + torches).
- b5d9fe3d Moss: the boulder-top moss was buried inside the stone (top y 0.34s vs real top 0.72s), only slivers showed. Now on the top face and at the stone's foot, sized to the rock (2-3 caps per big boulder), lighter mixed/yellowy greens (near-black greens dropped), fuzz blades kept. Placement moved to mossSpots.ts; scripts/moss-audit.mjs (+ moss.test.mjs): no patch in a house pad (hub-sign check skipped in plain node, fieldHub needs the browser). Shots run205/moss..moss4 (moss4 = after).
- Ledge/run: scripts/ledge-fall-probe.mjs (platform 1.6 m up, hold W): ledgeHops fires, max rise 0 (no float), falls straight down. Headless swiftshader gives only 1-2 frames per probe, so it is coarse. run200 hero sheet shows run leaning forward. No code change.
- tsc clean, npm 442/442. Not pushed/deployed. Open: Pip's name; Payton eye on moss/doors/hero; moss near hub signs not machine-checked.

## Run 206 (day block, review only)
- Reviewed grave (run199/doors) and ridge (run204/secret2) entrances: both dressed-stone doorway in a crag with torches, look consistent. tsc clean, npm tests pass (0 fail). No code change, no deploy.
- Open: grave door sits on a slope so the doorstep/left jamb hangs slightly above ground (sink or add a footing); hub-sign moss check and App Store items from docs/qa-playthrough.md not started.

## Run 207 (day block)
- Field temple doors (GateArch): door posts and threshold step now have deep stone footings below grade, so the grave door on a slope no longer hangs above ground. Shot: screenshots/run207/door/door-grave-s-4.jpg (left jamb meets the hill). tsc clean, npm 442/442. Not pushed/deployed.
- Open: hub-sign moss check not done; App Store items; Pip's name.
- Run208 (14 Nov, day block): hub-sign moss check (DIST=8 SIDE=-7 CAMY=2.2, shots screenshots/run208 north/east/west): no moss on signs, only grass tufts at post bases; no change needed. docs/qa-playthrough.md has no App Store readiness list, so none started. tsc clean, npm 442/442.
