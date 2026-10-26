# Brief 14 backlog

Self-found items, by bucket. [world] sections belong to the world agent, [char] sections to the character agent.

## [world] Found (Run 107)
Status: FIXED (commit) / OPEN / PROPOSED. Numbers come from real-input probes on the 8096 server.

### 1 Critical bugs
- FIXED d94dfdf: land foes walked into ponds, streams and the moat (Gray Fang e16 crossed the east stream: 15/108 frames wet). Now they stop at the shore (0/108).
- FIXED 54ca7a7 (Run 104; note: that commit is titled 'Run 105: seated thighs stay under the skirt', the shared index swept my staged knockback/leash hunks into it): sword knockback 7.2 m threw Gray Fangs out of view; foes chased you anywhere. Now 2.0 m and a 16 m leash.
- FIXED 42866e6 (Run 104): Fang barked every frame on slow frames (267 barks). Now first sight + one per 2.8 s.

### 2 Major visual
- FIXED 7aa4a27: broadleaf trees stood in the water (5 of 169 solid trunks, e.g. (88,51) in the east stream). Placement only avoided ponds. Now 0 of 164.
- FIXED 78143a9 (Run 112, re-checked Run 122): the stream's splash ring next to a still hero was huge (about 3 m across) and read as a target decal; rings now grow 0.25 -> 1.35 m and fade (fx.tsx WaterRipples).

### 4 Camera (Run 109; answers the [char] camera items)
- FIXED b33a526: on foot the camera sat 8.6-9.7 m back, 2.72 m up; now 6.2 m, 2.35 m up, 0.75 m shoulder (hero clearly bigger, sheet-cam-before-after.jpg). Fang heeled on the camera line; now 1.2 m behind on the far side, and he moves if he sits in view. A head ray against the real scene pulls the camera in front of eaves and walls.
- FIXED 9747dd7 + 1afac1c: small props in the lower and side frame out to 1.6 m short of the hero fade to 0.28 (the spawn well base is gone from the frame), and a big low blocker lifts the camera 1.25 m. 5e481f0: nothing within 1.3 m of the hero fades (push stone: 0/140 faded frames).
- FIXED 8390ae0: ride 8.2 m / 3.1 m up -> 6.9-7.8 m (by speed) / 2.85 m (sheet-ride-before-after.jpg).
- Checked, fine: doorways home/oak0/smith and the home room (4.2 m, line clear) with a settled camera.
- OPEN: instanced props (toadstools, stumps) and baked yards never fade; a toadstool can still fill a corner of the frame (the 'well' spot).

### 2b Floating props (Run 109 scan, screenshots/_r109float.mjs on 8096)
- OPEN: 201 of 5147 small meshes have their bottom 0.12-1.2 m over the highest ground under them with nothing under their centre. Most look intended (stall canopies, table tops, banners); not yet confirmed by eye. Worth a look first: the Oakstead row of r1.8 m cylinders at (0..5.5, -78..-96) up 1.1 m; a red box at (73.6, 537.7) up 1.14 m; dark boxes at (70, -108) and (54, -40) up 0.8-1.0 m. List: run109/float-before.json.
- CHECKED (Run 111, run111/before-*-a/b.jpg): the Oakstead row is 2.8 cm ropes 1.1 m up; the dark/yellow boxes are chests on rocks, carts, bombs on rocks. All deliberate; nothing grounded.
- FIXED e04ea13 (Run 111, camera): the run107 'camera inside hillsides' tour shots were a probe artifact (spots outside the meadow, shot mid-flight after an 800 m teleport). On real crests (grade 1.1) a slope hid him from the waist down; now feet visible at 3/3 (sheet-hill-before-after.jpg).

### 5 World / exploration
- FIXED d2f3c21 (Run 122): Gale's balloon position is saved (saves.ts `balloon`, same safe-ground rule as the horse). Parked spot survives save -> reload -> Continue; mid-ride, wet/out-of-field or missing (old files) go home to RIDE_AT (148,-40). Probe _r122balloon.mjs 6/6 ok (run122/balloon-save.txt); qa-save-roundtrip RESULT ok.

### 8 Performance / iPad
- Measured (run107/tour.json, renderer calls per view; the box's software renderer runs at ~1/30 real time, so frame time is not meaningful here): Oakstead gate 3729 calls / 511k tris, drawbridge 2100-5200 / 300-940k, the Vale 2909 / 541k; the outer regions 190-440 calls. The castle/Oakstead side is the hot spot.
- FIXED ad713db: castle keep 220 -> 31 draw items, gatehouse 153 -> 18 (shadow casters 133 -> 9, 97 -> 7), pixel-identical (sheet-keep-merge.jpg).
- FIXED 3ba5205: the 19 cottage yards near the square 589 -> 76 draw items (shadow casters 133 -> 19), pixel-identical (sheet-yard-merge.jpg).
- CHECKED 030ff5b (Run 112, run112/white.txt): re-counted from the drawbridge, the whole scene has 62 untextured pure-white meshes, not ~660 (the Run 107 count predates the keep/gatehouse/yard merges and geoSweep): 22 villager parts under hidden groups at (-8,5,83)/(-6,5,-104) (character area), 11 instanced, ~30 small camp props, 1 transparent. Nothing left to fix.
- FIXED e2ba0c0 (Run 111): renderer geometry count climbed every lap (3269 -> 6862 over 7 Oakstead laps): r3f's idle-queue dispose never ran (0 of 5306 unmounted geometries disposed). geoSweep.tsx disposes removed geometries no longer in the scene: 3024 -> 3857, flat from lap 2.

### 6 Run 112: softlocks, sound, water rings, ride camera
- FIXED 867dbde: softlock audit over all 13 temples (screenshots/_r112lock.mjs, flood fill + progression to a fixed point): 12 complete; Sun Hollow's 'stone, seed and step' room could not be finished (its eye sat 4.4 m behind cdMix, the door it opens). Eye moved inside, crate clamp fixed; after: nothing unreachable in 13 of 13, real-input solve passes (run112/mix-*.jpg).
- FIXED 0d14453: ride camera 3.7 m up, 2.6 m off the shoulder, looking 1.5 m ahead: the horse's head and neck show (run112/sheet-ride-horse.jpg).
- FIXED 56f047f: footsteps by surface: 7 of 11 checked floors played the wrong sound (castle hall, drawbridge, stone stream bridge); now 10 of 11 (arena floor unknown). Drawbridge walk: 12 of 12 steps wood.
- FIXED 78143a9: splash rings. Jump-landing outer ring 3.8 m radius -> 2.1 m, running-step ring 2.2 -> 1.3 m; fx.tsx WaterRipples froze at their render-time size and opacity (static decals); now 24 pooled rings grow and fade every frame (run112/sheet-ring.jpg).
- CHECKED 14daf37 (run112/amb.json): village and drone ambience follow the place, nothing lingers after leaving.
- FIXED 5e0f102 (Run 116): water ambience was 0 at the river, streams and moat; now waterSoundAt (waterRuns.runNear + moat ring) feeds setScene: river bank 0 -> 0.0225, 8 m off 0.0077, moat 0.0089, drawbridge 0.0135, pond unchanged 0.0131, Oakstead 0.
- FIXED 2d70090 (Run 114): fire crackle by world fires (fireNear.tsx -> music.setFireNear): night fire pit 2 m 0.012 (was 0), 5 m 0.0072, 12 m 0, day 0.

### 7 Run 114: arena, loudness, alive world, region grade
- FIXED 2b421b1: arena floor is packed sand on high gfx (plain green on low, BiomeDress is high-only): footsteps pinned to dirt within 38 m (sheet-arena-floor.jpg). Low-gfx arena green: FIXED 3aa2d0e (Run 116, BiomeDress kept for the arena on low + sand tint; sheet-arena-sand.jpg).
- FIXED c953e13 / e68511f: loudness pass (screenshots/_r114loud.mjs, 140 sfx + 6 beds, loud-before/after.json): temple drone -40.5 -> -47.5 dB RMS, howl -7.5 dB, cry -4 dB, water step -2 dB; jump/thud/throw/chop/fire up ~12-16 dB from inaudible 220-280 Hz puffs.
- FIXED ba46ad2: one ground-bird group on the open east green (60,-30); all groups flush at 5.5 m (sheet-birds.jpg).
- FIXED 1e22b0b: marsh reeds sway (10 of 10 moving); grass, flowers, trees already swayed.
- FIXED f9ad3bb: region grade: village warm, hush/forgotten woods murk (fog 16-212 m), castle clearer air (sheet-grade.jpg). Mild by design; castle shift least visible.
- FIXED 36f2e75 (Run 116): hush pushback was a bug: the heartland ring (collideRidge) was laid over the hidden west and projected heroes to the nearest pocket (trace: move step -> (-172,-192)). New opening "The Deer Trail" + hiddenWest() zone; deer trail sweep 142 samples 0 blocked, real walk r200 -> hush mouth in 9 game-s (sheet-deer-gap.jpg).

### 10 Run 116: hush wood
- FIXED 87111bb: the hush bowl was bare grass. hushWood.tsx: 64 instanced dark trunks (solid, treeSolids "hush") with drooping teal tiers, 240 ferns, glow caps at roots, flagstone + lantern path mouth -> pool -> falls. 7 instanced draws, shown within 150 m: calls 944/401/487 -> 952/421/386, tris +10k (sheet-hush-wood.jpg).
- FIXED e1f19f1 (Run 117): cliff trail now starts inside the ring and leaves through the Side Cave (was 0.03 rad off the hole, in the wall); south trail gets a notch in the gorge's north wall, a walkable fallen trunk over the river and a cleft in the south wall (the hush log still needs the axe). Sweeps: cliff 182 / south 119 samples, 0 blocked bar the log; real walks 8.0 / 8.3 game-s end to end (sheet-trails.jpg).
- FIXED 331149e (Run 117): hush trees between chase camera and hero dither out (trunk 0.22, overhanging canopy 0.25), 0 extra draws; glow caps 0.13 -> 0.22 m (sheet-hush-fade.jpg).

### 11 Run 117: east fields
- FIXED 54a08ee: east fields were the barest stretch in the ring (6-spot survey). 38 boulders, 340 wildflower tufts, and the Sun Ring at (150,85): nine stones, day hint, at night the centre lights them and pays 30 coins once (quest sunRing). 7 draws, ~12k tris (sheet-east-fields.jpg).
- FIXED 1ae5870 (Run 118): Sun Ring stones are tapered, faceted, leaning standing stones with moss and a carved sun on each inner face, and a big carved sun on the centre stone that warms at dusk (sheet run118/sheet-sun-stones.jpg). The 6 "extra" coins were wonderPack's once-a-day dusk gift (pay(6, dusk-<day>)) set off by the probe's clock jump, not a double grant.
- FIXED 236c4a3 (Run 118): north-west hill and north field dressed: 44 boulders, 52 lush bushes, 352 wildflower tufts (the commit message says ~500; the scene count is 352). The Lookout (-70,132): cairn (12 coins), bench, old oak; the Hollow Oak (48,138): 20 coins in a hollow with a visible coin. Probe deltas [12, 20] (sheet-north-fields.jpg).
- NOTE: React "final argument changed size" warning: not on a fresh page (_r118console.mjs, 5 spots, 0 errors/warnings); it came from HMR while effect dep lists in hushWood changed between edits.

### 12 Run 120: castle approach, region music, keep road
- FIXED ad91a1f: castle approach (chase-cam walk-up, sheet run120/sheet-castle-approach.jpg): moat, working drawbridge, chains and torches were already there; heraldry was the weak part. Four long hanging crown banners (two on the gatehouse towers inside the approach frame, two on the keep), 8 small meshes, gate calls 1640 -> 1717.
- OPEN (camera, WorldCanvas owner): on the approach the chase camera's frame tops out around 12 m, so near the gate the towers are cut off and the castle reads less enormous than it is; a gentle upward pitch near big landmarks would help.
- FIXED 08793ed: region music measured (_r120music.mjs, 100 ms sampler): oakstead / field / castle / forest / water-dungeon themes, equal-power crossfades, max 2 tracks only during fades (<= 1.1 s), no silent stretches. The outdoor castle yard played the field theme; now the castle theme inside the walls.
- FIXED 943e69d: the keep-road 'broken span' (0.2,-10) was a brown table shape round the hero at the chase camera; now a plank footbridge with rails (one snapped) over a dry stony stream bed (sheet-road-bridge.jpg).


### 13 Run 122: balloon save, mystery-shape hunt
- Hunt: top-down ortho tiles of the ring (_r122top.mjs, run122/top_w_*.jpg, 12 x 160 m) + free-camera stills (_r122eye.mjs) + ray pick (_r122pick.mjs). Float re-scan (_r109float.mjs TAG=r122): 211 of 5181, top hits are the zip-line cable, tree canopies and the keep-road bridge: all deliberate.
- FIXED 0eed0de: the secret cave west of the arch (-124,-56) was a bare grey 20 x 5.6 m walled box with a flat lid standing in open grass. Now a grassy barrow hill with a rock face, dark mouth and boulders (barrow.tsx, 3 draws, visual only; corridor and colliders untouched). Sheet run122/sheet-secret-cave.jpg.
- FIXED b897b10: the field arch (-108,-56) stood side-on to nothing; turned 90 deg and moved to x -106 so it frames the cave mouth. Sheet run122/sheet-field-arch.jpg.
- FIXED 4636518 (Run 123): Sun Shrine: pitched tile roof, gables with a gold sun, plinth, pilasters, 12 side + 2 back windows (shrineDress.tsx; door still reachable, run123/shrine-door.txt). Sheet run123/sheet-sun-shrine.jpg. 21daa92: its two brown boxes are the push blocks; now carved with gold rings (run123/sheet-push-blocks.jpg).
- FIXED 67b4ae8 (Run 123): Oldroot mouth is a boulder crag with a dark throat (run123/sheet-oldroot-mouth.jpg). 3a5c836: walking straight in never opened the cave (collideMouth band shoved the hero to dx +1.7, outside the trigger); now enters (run123/oldroot-walkin.txt).
- FIXED c8ab10b (Run 123): field arch is coursed stone with keystone and moss (run123/sheet-field-arch.jpg).

### 14 Run 126: dungeon identity
- CHECKED: push-block rings in 13 dungeons (run126/sheet-push-blocks.jpg): coloured blocks with dark rings, plain ones gold; nothing odd.
- FIXED cdc3f22: entrance survey (run126/sheet-entrances-before.jpg): Reed Crypt (marsh) and Glass Swamp (fen) were the closest pair (teal water floor, dark wall, green haze). Fen is now a drowned glasshouse with iron frames, glass walls and roof, planters, lilies and bright daylight (sheet-glass-swamp.jpg).
- FIXED a33fce9 (Run 129): the shared dark wooden door (puzzleLayer DungeonDoor). Each temple now has its own (doorStyles.tsx, instanced faces on the lifting slab): reeds, glass, grave slab, brass gear, iron portcullis, root curtain, red lacquer, crystal, scallop, sun disc, hedge, iron-strapped slate; cavern keeps the planks. Sheet run129/sheet-doors.jpg.
- FIXED fd6874b (Run 129): Clock Tower black at spawn. biome.tsx also drew the castle keep's round hall there; its dark outer wall (r 17.75) runs through the spawn (0,16.2), so the chase camera sat outside it. The spire now draws no biome shell. Walk-in from the meadow verified (run129/sheet-spire-spawn.jpg, sheet-spire-walkin.jpg).

### 15 Run 132: doors in play, cavern door, temple sound
- CHECKED 6ca16a0: the Run 129 doors open in play (_r132open.mjs): Clock Tower switch door, Reed Crypt key door, Sun Hollow boss door: shut, then open, hero walks through (run132/sheet-doors-open.jpg, open_*.txt). Nothing broken.
- FIXED e25ef81: Sun Hollow (cavern) had kept the planks; now a rough rock door with a gold sun ring (run132/sheet-cavern-door.jpg).
- FIXED 81c4354: temple ambience was 5 shared beds plus the same cave drip everywhere; Clock Tower = Frost Ridge exactly. Spire: own machine hum + clock ticks; ridge: wind gusts; crater: lava bubbles (run132/ambience.txt).
- FIXED 26d92f0 (Run 134): waste/fen/vault/echo/grave have their own accents (sand hiss, glass chimes, far coins/steps, crystal hum, low wind + creak), all under the old drip (run134/ambience.txt). 8f64752: every temple has its own theme (group variants: own key, lead, tempo; run134/music.txt).
- FIXED 8f64752 (Run 134): temple to temple now re-picks the theme (music.ts setScene); hollow (forest bed) gets its own theme case.

### 16 Run 136: grave door, bazaar camera, Wild Pond
- FIXED 39675c4: the Gravewatch door's carved cross is now a plain inset frame (run136/sheet-grave-door.jpg).
- FIXED 399cdcb: the bazaar shop camera put the hero's head over the left quarter on iPad. It now sits 4.1 m out and 2.95 m up, with the hero 1.65 m aside; the board and wares are clear at 1024x768 and 1366x1024 (run136/sheet-bazaar-cam.jpg).
- FIXED be3d4be: the Wild Pond (268,-448) was a water disc 1.65 m over flat grass, because the 236 m baked grid averaged its dip away. You saw a dark oval from above, nothing from eye height, and you swam on grass. It now has a real basin: a wavy shore, a 0.22 m wading shelf, a 1.27 m deep middle where swimming starts (pondU > 0.62), a berm on the falling east bank, water shaped to the shore, and instanced reeds, stones and lily pads (wildPond.tsx). Sheet run136/sheet-wild-pond.jpg, depth line run136/wild-pond.txt.
- OPEN (probe): in the meadow, a mid-game teleport from a probe (live.x/z or warpTo) snaps back to (94.4,-170.7), so the wade/swim walk was checked with the field functions rather than by walking in. Owner of WorldCanvas.tsx.

### 17 Runs 140-145: water, iPad perf, moat
- FIXED 1698885 / 12dbd8b (Run 140): canyon river and plunge pool followed the ground (were up to 13 m in the air); the giant-tree brook has a carved channel (run140/water-sweep.txt).
- FIXED a40e66d (Run 140): more StaticMerge (castle-yard stalls, town signs, canyon bridge/shelves), about 170 fewer draw calls (run140/perf.txt).
- FIXED 4ac1c3e (Run 142): FogCull (fogCull.tsx) hides static props past fog + 40 m or under 1 px beyond 80 m, with hysteresis; landmarks never hidden. keep 1678->1366, giantTree 1587->1097, edge 1834->863 draws; same-frame off/on shots 0-12 px (run142/perf.txt, sheet-fogcull.jpg).
- FIXED 13c5679 (Run 145): moat water sank up to 0.34 m on the east/SE where the outer bank was below it; clean edge (run145/sheet-moat.jpg). A Run 142 bank levee was tried and dropped (jagged edge).
- OPEN: small pools 86,54 / -16,-136 / -331,-148 / -104,-176 have a few edge vertices 0.9-1.6 m over the ground (run140 sweep).

### 18 Brief 15 (docs/brief15.txt), world order
1. Trees (top priority, Payton): eye-height survey of every kind on high and low (iPad = low = the lite builders); root flare, branches, clustered clumps, 2-3 greens, per-instance size/turn/tint, oak/pine/birch; keep FogCull/StaticMerge, perf before/after; run148/sheet-trees.jpg.
2. Christian details (Protestant plain crosses only: no crucifixes, rosaries, saints; no invented Bible verses; fictional inscriptions clearly fictional): varied graves (some weathered stone or modest wooden crosses, others names/dates/flowers/moss); a carved cross with real depth in an old chapel/memorial if one fits; one memorial to someone who sacrificed to protect others, consistent with the story (check lore first); run149/sheet-crosses.jpg. Note: this replaces the earlier "nothing churchy" rule for plain crosses. The Run 136 Gravewatch door stays plain unless asked.
3. Then own picks from brief 15: grass cutting feel (and no grass through floors/rocks), faceted rocks and readable cliffs, building identity (roof thickness, beams, chimneys, shutters, no gaps/floating), Sun Meadow from every angle (castle silhouette, distinct cottages, fountain landmark, living sheep), logs/mushrooms, water motion/highlights.

### 19 Runs 148-149: trees, graves (brief 15/16)
- FIXED 941ff84 (Run 148): trees overhaul (lush/trees.tsx): root flares, clustered crowns with lighter tops and darker undersides, limbs, a real birch, shaded pines, per-tree tint and width. iPad oak 1668->220 tris (run148/sheet-trees.jpg, perf.txt).
- FIXED 4c68bbd (Run 148 pass 2): soft merged-lobe crowns (no faceted icosphere clumps), white birch with bark marks and an oval merged crown, limbs into the crown, steeper pines, lean/squash/hue per tree, roots sunk on slopes; iPad oak 304 tris, high 706 (run148/sheet-trees2.jpg, gameplay camera).
- OPEN (probe): the follow camera goes top-down when the hero is held near slopes/trunks, so _r148play.mjs only gives clean shots on open ground.
- OPEN (trees, brief16 s10): logs/fallen branches/mushrooms under trees; "ancient" and landmark families; check leaves against buildings.
- OPEN (probe): the Whispering Woods sometimes rendered as teal ground with ball-on-pole trees for a few seconds after the hero arrives (the far stand-in before near content mounts?). Seen once in a probe; check in play.
- Brief16 world checklist pulled in: s7 Sun Meadow lived-in, s8 terrain/paths, s9 grass (no grass through floors/rocks), s11 rocks/caves/cliffs/ruins, s12 buildings (roof thickness, beams, chimneys, shutters, no gaps), s17 books (some crosses, others maps/math/plain), s18 graves (varied, not gloomy), s40 environmental life, s51/53 visual defect hunt and cohesion audit, s56-59 props, small animations, landmarks, discoveries.

### 9 Small polish
- FIXED ce655cf: the hard 20 m foe leash used to run after the shoreline check and could pull a foe into water.

## [char] Found (Runs 101-106, character agent)
Status: FIXED (commit) / OPEN / PROPOSED. Depths are the lowest leg vertex compared with the standing sole (cm, < 0 = in the ground); skirt pokes are thigh vertices compared with the skirt's own surface. All from in-game probes (scripts in screenshots/run10x/).

### 2 Major visual
- FIXED 6deb9ba: climbing, the back thigh came out through the tunic skirt (worst 25.9 cm). Now worst 0.6 cm.
- FIXED 54ca7a7: seated thighs poked through the skirt by 1.4-1.9 cm. Now 0.8-1.0 cm; walk 0.7, run clear.
- FIXED e3d6827: forward thighs went through the longer skirt (sit 14.7, run 6.6, ride 5.4 cm). Now 1.6 / 3.2 / clear.
- FIXED (Run 125): the scholar outfit's gold collar band sat at torso y 0.58, in front of the chin, and read as a gold bar across the mouth on every scholar (Cobb, Fern and three more). Now a slim band at the neck base (y 0.50); mouth clear. Found by raycast (run125/_pick.mjs); sheet run125/sheet-scholar-collar.jpg.
- FIXED (Run 127): Gray Fang (and the Plusling, same wolf coat) had a fur ball and a cloud of loose fur tufts floating 0.3-0.6 m over its back. The torso capsule is laid along the body, but the chest lump and the WolfFur ruff were still placed for the old upright body. Now laid down the same way: ruff round the neck, dark stripe on the back. Loose parts touching nothing: 2 tufts at 1.6-2.0 m -> 1 small neck tuft at 0.9 m (run127/_parts.mjs). Sheet run127/sheet-grayfang-fur.jpg.
- FIXED (Run 128): the Gray Fang still read as a porcupine (about 90 thin dark quills radiating out, 42 more round a thin rod tail). Now 8 broad tufts lying back on the shoulders and haunches, a fuller 11-tuft neck ruff swept back, a pale chest bib, a dark saddle down the back, upright pointed ears, and a bushy tail (3 fur lobes with a dark tip and 10 tufts). Same colours, red eyes and fangs kept. Meshes 144 -> 91 (fewer draws); nothing floating (run127/_parts.mjs). The Plusling shares the coat and gets the same. Sheet run128/sheet-wolf-fur.jpg.
- FIXED (Run 128): the Temple Warden boss (and the Leftover, same champion body) was a stack of plain boxes: the head floated 13 cm over the torso (no neck), the arms sat inside the torso so only two flat stubs showed, and the helm was a featureless box. Now an armoured temple knight: tapered steel breastplate with a gold sun, gorget, brass pauldrons, belt and buckle, red tabard, steel arms with gauntlets out from under the plate, greaves and boots (sole height unchanged, -0.91), great helm with a red crest and two amber eyes in the visor slit. Survey (run127/_foes.mjs): glyphite, emberling, umbral and the remainder looked fine; the horse is not in the char lab and was not surveyed. Sheet run128/sheet-warden.jpg.
- FIXED (Run 130): the Gray Fang / Plusling snout was a 0.5 m straight rod in side and three-quarter views. Now a tapered muzzle (0.098 -> 0.045 m, 0.32 m long), a dark nose tip, a pale lower jaw and a brow lump joining it into the skull; fangs moved under the new jaw. Fur tufts have 6 sides (were 4) and are shorter and wider, so they read softer. Sheet run130/sheet-wolf-muzzle.jpg.
- FIXED (Run 130): the Temple Warden's back had a bare pale plank standing up behind the head with no hilt (a mystery shape in side/back views). Now a sheathed greatsword slung diagonally: leather scabbard with gold chape and locket, gold crossguard, leather grip and pommel over the left shoulder. Sheet run130/sheet-warden-sword.jpg.
- FIXED (Run 131): the Warden's scabbard stood about 4 cm off the back plate; now flat on it (leaning with the plate's taper) and held by a chest strap. The thin red sliver in front of its helm was the lizard tongue flick (shared foe rig) poking out of the visor; the tongue is now off for the Warden/Leftover like the wolves. Sheet run131/sheet-warden-fix.jpg.
- FIXED (Run 131, was OPEN in the Run 130 horse survey): the horse read as a thin, long-necked foal under the big-headed rider. Now sturdier: barrel 5 cm deeper (top kept under the saddle), fuller chest and rump, neck 0.17/0.28 m (was 0.13/0.22), upper legs 0.13-0.15 m (was 0.105-0.125), thicker cannons and hooves, a slightly wider stance. Seat unchanged (saddle 3.97 m, rider legs 3.92 m, run130/_ridepos.mjs). Hoof depth (run131/_horse.mjs): idle -1, ridden -1, walk -1, gallop -2 cm (was -1; a tilted, wider hoof edge for one frame; Run 133: hooves 6 mm higher, gallop back to -1, idle/ridden -1, walk 0). The rider's head turn while riding is 0 rad (gaze targets are off when mounted); the side view only looked turned because of the big head. The unridden idle probe spot is fixed (horseLeft at the spot). Sheets run131/sheet-horse-sturdy.jpg, run131/sheet-horse-side.jpg.
- FIXED (Run 133, iPad): in the castle bazaar the ware slots were pictures only, so on iPad the stick was the one way to look at another ware, and the board said "Left / right to look". Each slot is now a tap target (bazaarPick), the hint reads "Tap a ware to look at it." on the pad UI, and the hint/wallet lines are 14 px (were 12). Verified with a touch tap on the 3rd slot (Oak shield, index 2). Sheet run133/sheet-bazaar-tap.jpg.
- OPEN (Run 133, world/castleYard camera): at iPad 4:3 the bazaar shop camera puts the hero's head and shoulder over the left quarter of the screen (the hero stands 1.05 m off the camera line). Move the hero a little further aside or the camera a little higher. Same sheet.
- FIXED (Run 135, iPad talk box): the speaker name was 13 px at 70% white, letter-spaced, hard to read over the black box. Now 16 px semibold gold (both plain and pick boxes). The talk box has no portrait (OoT-style; the speaker shows in the scene). Text stays 18 px. Sheet run135/sheet-talk-name.jpg.
- FIXED (Run 135, companion bubble): the line is plain and iPad-aware ("Hit the dummies. Tap Sword to swing. Hold Sword to spin."), and the rarity rules from Run 89 still hold (help once per 10 min, 40 s apart). It was 14 px in a 320 px box and stayed up 4.6 s for a 12-word tip; now 16 px / 384 px on touch, up 5.5 s (3 s + 45 ms per letter, max 7 s). Sheet run135/sheet-bubble.jpg (the bubble is frozen in place for the shot: it times out before a screenshot finishes on the box).
- FIXED (Run 135, hurt feel): only hurtField started the flinch pose. The years boss, relic burns, the canyon bridge and the outpost wolf take hearts with setState directly (a red flash or nothing). Now the Player frame flinches and flashes red on any heart drop that is not to 0. Measured with a direct set({hp: hp-3}): hurtT 0.25, 0.15, 0.1, 0 (hurtField: 0.25, 0.15, 0.1, 0). The before number for a direct hit is from the code (nothing set hurtT); my first before-probe used a second store copy and is not valid.
- FIXED (Run 135): the quiz header ("THEY WAIT FOR A PROOF · TWO TRIES") is 16 px stone-700 (was 13 px stone-600); class only. Sheet run135/sheet-quiz-header.jpg.
- FIXED (Run 137, talk camera): the side-on two-shot (3.6 m out from the midpoint) put the hero's big head over the right third of a 4:3 iPad frame and the NPC low, half behind the talk box. Now over the hero's shoulder (1.5 m back, 1.75 m aside, 1.85 m up), aimed a little past and below the NPC's face. Fern, NDC (face / hero head): 1024x768 before (-0.61,-0.06)/(0.54,0.37), after (0.26,0.30)/(0.85,0.28); 1366x1024 after (0.28,0.33)/(0.98,0.17); 1440x900 after (0.15,0.26)/(0.59,0.26). The talk box top is at NDC -0.23 / -0.42 / -0.68, so the face is clear of it on all three. Only Fern tested; a prop between camera and NPC (the lamp post here) can still stand in front. Sheet run137/sheet-talk-cam.jpg.
- FIXED (Run 137, item get): a big find outside a chest (a gift or reward: bombs, lantern) kept the chase camera behind him, so you saw his back and two fists in the air, never his face or the find. Now the camera orbits (not a straight lerp, which ran through his head) to his front-left, 4.1 m out, so his face and the held-up find sit above the item card, then orbits back when the card closes. Small finds (coin, arrow, seed, apple, mushroom, wood, fish, cooked) keep the chase camera. Chests keep their own Run 108 swing. On the box the swing was still about 3/4 done at 14 s (1/50 speed); on an iPad it takes about 1 s. Sheet run137/sheet-item-get.jpg.
- FIXED (Run 139, held-up items): the item-get bomb was the dark grey belt icosahedron (a blob), and the lantern, Nana's drink, the fishing pole and a caught fish had no model: they fell through to the yellow gem. Now a round navy bomb with a shine, brass cap, curled fuse and a flickering spark; a brass lantern with glowing panes and a warm additive halo (no light source); a glass bottle of red drink with a cork; a stout rod with a cork grip, reel and red-and-white float; a silver-blue fish. Held at 1.95 m (was 1.72, inside the top of his big head, so a bottle or pole hid behind it). Fish is in the code but not shot (a catch keeps the chase camera). Sheet run139/sheet-held-items.jpg.
- FIXED (Run 139, talk camera indoors): talking to Pip at home used the room chase camera (the Run 137 shoulder shot was outdoors only), and Pip stood in the back wall behind the black doorway, hidden by his head. Two causes: the villager-shove pushed indoor NPCs out of the house footprint (into the walls), and Pip and Nana were drawn twice (villager list on the door spot + house.tsx at the room spot). Now the in-room NPC isn't shoved, one Pip/Nana each (house.tsx, with their dialogue looks, standing still), and a face-to-face talk indoors (< 4 m) gets the shoulder shot, picked once per talk inside the walls and clear of furniture (a few rays). Checked: Pip 1024x768t, 1366x1024t, 1440x900 (face upper middle, clear of the box); Fern outdoors unchanged; Bess across the shop counter keeps the old room camera. Not shot: Nana. Follow-up: in the shop probe the hero stood 9 m from Bess with the camera on the wall; check how a real counter talk frames her. Sheet run139/sheet-talk-indoor.jpg.
- FIXED (Run 141, Bess at her counter): Bess's spot was 18,-52 in old village units, 16 m south of the stall, outside the room (the stall sits outside the old-village box, so the conversion never matched), so a counter talk showed the hero's back and an empty counter. Now she stands behind the counter (world units, worldAt) on a 0.5 m step (house.tsx, with a collision box so the hero can't walk into it), and the talk camera lifts its aim and height by the step (TALK_LIFT). Face clear above the counter, hero at the right edge: 1024x768t, 1366x1024t, 1440x900. Lila at the inn already framed well (unchanged). Not tested: walking into the step box (only the code path). Sheet run141/sheet-bess-counter.jpg.
- OPEN (Run 141, villager spot audit, needs a call from Colton/world): Wren, Odd, Nell and Brant are written as ...vWorld(old x, z) with no worldAt, and NPCS converts anything inside the old-village box again, so each one stands 50-60 m south of the spot that was written: Wren meant -9.7,-124.2, now -15.7,-176.4; Odd meant 13.0,-127.4, now 21.0,-181.6; Nell meant 3.2,-114.5, now 5.2,-160.6 (inside the mill's footprint, pushed to its wall beside a door, run141/before-nell-1024x768t.png); Brant meant -19.4,-117.7, now -31.5,-165.9. Fix: add worldAt: true. Not done because it moves four villagers across the map (quests/regions may now depend on where they stand). The audit also flags oak0-oak6 and Pell at their houses' centres (errand villagers whose home is the house; looks intended). Probe: screenshots/run141/_npcspots.mjs.
- FIXED (Run 144, villager spots): Wren, Odd, Nell and Brant now worldAt (converted once). Grep first: no quest, region, trigger or probe uses where they stand (their lines only talk about the house past the south rise; chronicle/night mood use the id only; castleYard's "odd" is a bazaar stall). Nell (3.2,-114.5) and Brant (-19.4,-117.7) at their written spots, open flat ground. The written spots for Wren (inside Nell's house, oak5) and Odd (1 m inside Oat's house, oak4) were in walls, so Wren is in oak5's front yard beside the door (-7.9,-118.7, facing 2.9) and Odd on oak4's doorstep (14.6,-125.2, facing 2.7), 1.3 m off the wall. Probe (run144/_walk.mjs, 1024x768t): start 4.5 m out in front, walk up with W, nearNpc set, E opens the talk for all four, NPC on the ground (npc y = hero y), face clear above the box. Before: Wren's talk never opened, Odd's camera was inside a building, Nell was in the mill wall, Brant was half behind the hero's head. Sheet run144/sheet-villagers.jpg.
- TESTED (Run 144, Bess's step): walked into it with W held for 24 s from both counter ends (run144/_step.mjs): stopped at local |x| 4.02 (box 3.6 + 0.42 hero pad) both times, hero y stayed 0 (no climb, no sink). Shot run144/step-west.png.

### 3 Movement / controls / animation
- FIXED decde39: no pull pose. He walked away from the stone with arms swinging and the sword out. Now he faces it, leans back, hands on its top edge (8-11 cm off), backward steps, sword sheathed. Tested on a real stone; the earlier "pull crash" did not reproduce (61 pulling frames, no errors).
- FIXED a8241ac: the jump tuck kicked the knees back (7-14 cm behind the hips, toes down). Now knees 14-21 cm forward, boots 5 cm higher than standing.
- FIXED 79af4a7: landing put the boots 11.1 cm into the ground. Now worst -4.0 cm, only on the first grounded frames (headless low fps).
- FIXED 41a3240: the faint ease-in put the legs 19.2 cm into the ground. Now worst -1.4 cm.
- FIXED 9e996d4 / f226777 / 763671d: push brace feet (-4..-8 -> about 0), faint kneel (-9..-22 -> +0.6), hurt flinch elbows bent backwards.
- FIXED c33ac9a: a short hop landing straight out of the tuck dipped the boots 4.6 cm for one or two frames. While the landing squash is on, the body is lifted by however far the lowest sole is under its standing height. Now worst -0.1 cm (run121/_jump.mjs, strip run121/landing-before-after.jpg).
- STALE (Run 110 code, re-read in Run 124): no sheath sound at the start of a pull. WorldCanvas now stows on `live.pulling` too and plays sfx.swordSheath on the change; not re-probed by sound count.
- FIXED 7623682 (Run 124): at the castle gate the chase camera showed only ~11-13 m up the gate wall, cutting off the towers. Within ~20 m of the drawbridge, facing the castle, it pulls back 1.4 m, sits lower and aims higher: 20-22 m (z50 13.2 -> 21.7, z58 11 -> 20). Sheet run124/sheet-gate-camera.jpg.

### 8 Performance / iPad
- OPEN (camera, not in char files): from the normal gameplay camera at 1024x768 (run106/look-sheet.jpg) the hero is small, about 1/8 of the frame height at the start spot, and the well frame and Fang stand between the camera and him. Near Tuck the camera sits inside a roof edge and a pumpkin fills the foreground. Needs a camera-occlusion fade or pull-in, which lives in WorldCanvas.
- OPEN: page screenshots time out on the box, so the touch UI could not be shot this run; canvas-only views.

### 9 Small polish
- OPEN: ride side-view probe camera frames the rider badly; ride skirt judged by numbers only.

### 2 Major visual (tour, Run 107)
- OPEN: the follow camera ends up inside hillsides on steep ground (tour shots mount, snow, river show a slope face filling the view); it needs a terrain-aware pull-in.

## [char] Found (Runs 108-110, character agent)
Probes and sheets in screenshots/run108 and screenshots/run110.

### 3 Movement / controls / animation
- FIXED 337e751: sword cut in sync (whoosh 0 -> 67 ms after the button; foe hits 34 -> 107 ms, they used to land during the wind-up; blade crossing 150 -> 134 ms).
- FIXED 6efd9fa: block push moved the stone on the first braced frame with the hands 84 cm off it. Now a 0.22 s brace, palms on the face (2-3 cm) first, slow-fast-slow 0.5 m steps, grid-exact, one scrape per real step (no scrape into a wall).
- FIXED f5722e5: horse hooves hovered (no hoof down in 25/30 walk, 29/30 trot frames; gallop beats 8-20 cm up, the gallop legs out of step with the hoofbeats). Now a hoof is down every walk/trot frame and on every beat (0..1 cm).
- FIXED (previous section's OPEN) aedf4ac: sheath sound when a pull starts; no re-sheath when the pull pauses.

### 4 Missing interactions
- FIXED e11a796: chest reveal. The camera stayed behind him (his back hid the chest, face and find); now it swings to his front-side. Axe, flute, compass, key and hearts showed as a yellow gem over his head; each has a model now.

### 2 Major visual
- OPEN: from the ride camera (directly behind) the horse is mostly hidden by the rider; reads as a brown rump and legs (camera owner).
- OPEN: horse rear (stopping from a gallop) not probed after the ground lock.
- OPEN: during a pull pause the sword shows again for a moment (actors' braced flag follows live.pulling), silently.

### 9 Small polish
- CHECKED Run 110: villagers face the hero when talking (0 deg error, 2 villagers x 3 sides), no T-poses, idles move a little (tallow 6 cm in 1 s). The lowest-vertex feet metric read -15..-27 cm for all ten on the Oakstead street while the frames show feet on the grass: metric suspect (raised street ground or a hidden child mesh), not a confirmed bug.

## [char] Found (Runs 113-115, character agent)
Probes and sheets in screenshots/run113 and screenshots/run115.

### 3 Movement / controls / animation
- CHECKED 62c758b: React hook-order errors not reproducible on a clean load (0 page/console errors through ride, pull, chest, talk); the Run 110 ones came from an HMR edit of nearMount.tsx mid-run.
- FIXED dae5d69: stuck touch. Holding the touch Talk button opened the talk, the pad hid under the finger and talkHeld stayed true through and after the talk. Buttons now release on unmount and lost capture.
- FIXED ad24b62 (previous OPEN): horse rear pitched her nose DOWN (dived onto her chest, hinds 3-17 cm up, rider 24 cm off the saddle). Now nose up, saddle pivot, hinds 0-1 cm, forelegs folded; root rotation YXZ so slope pitch no longer rolls her sideways at a 90 deg heading.
- FIXED 1d90cef: rider used last frame's saddle height; hip-to-saddle range at a gallop 10 -> 1 cm (trot 5 -> 1).
- FIXED 33a3f37 (Run 119): enemy attack tells. Tell pose (crouch + head glint 0.35 s) and one growl/hiss per wind-up; swipe wind-ups 0.32-0.4 s; Bog Lizard tells 0.36 s before spitting. Gray Fang 3 growls in 3.45 s (WIP 13 in 3.4), Bog Lizards 2 tells in 3.45 s (WIP 44 in 4.5); no glint on far foes.

### 2 Major visual
- FIXED 6085f54 (previous OPEN): sword showed during the pull pause; stays sheathed until A is released.

### 9 Small polish
- FIXED 68cab2e: iPad HUD text. Compass letters 5.7-6.4 -> 13.1 px on screen, heading 9.8 -> 13.1 px, quiz subtitle 11 -> 13 px on one line. HUD panel 16 px taller.
- CHECKED Run 113: touch buttons >= 56 px, gaps 8 px, no page scroll or text select, prompts only near something usable (1024x768, 1180x820).
- OPEN: the dev Cheats panel's "Home" is 11 px (OverworldScreen, dev only).

## [char] Brief 15 queue (Run 146, character agent)

From docs/brief15.txt (Payton, 2026-10-18). Order set by Payton/parent:
- DONE (Run 146, dea9c22, sheet run146/sheet-wolf.jpg; charlab front/side/3-4 only, in-game eye-height shot NOT done: probe framing failed) Gray Fang must read as a real wolf: long narrow muzzle, deep chest and narrow waist, long legs, bushy tail held low, upright pointed ears, thick neck ruff, grey with lighter belly and face markings; soft layered fur, not spikes (the cone tufts read as spikes).
- DONE (Run 147, 9fd9874, sheet run147/sheet-brows.jpg; charlab Lila+Gil x 9 moods, talk on) NPC brow/lid clipping into the eye during a talk (Payton's screenshot of Lila: a dark line across the middle of one eye). Clamp brows above the eye top on every NPC and expression; check the half/squint lid lines too.
- DONE (Run 147, c47c02d, sheet run147/sheet-hair.jpg; wolf pass 2 d9cfddf + 499c053 too) Hero hair: Ocarina-of-Time Link-style CENTER part (overrides the old side-part rule): bangs swept left and right from the middle, framing the face to about the cheek/jaw, short overall; keep hat, ears, face, no freckles.
- OPEN Books: varied covers, a few with an embossed cross that follows the cover's perspective, others math diagrams, maps, patterns or plain leather.
- OPEN One family home gets a small plain cross on a shelf or wall; ONE fitting NPC wears a small plain cross pendant that moves with them. Protestant plain crosses only: no crucifix, rosary, saints or Catholic imagery. Real depth/material, not decals. Never invent Bible verses.
- OPEN Then own picks from brief 15's character side: NPC individuality (angular anime faces, defined nose, subtle blush, no freckles, no red mouth rings, no floaty idle bob), sword hit sounds/FX by surface (grass/stone/armor/enemy, hitbox matches swing), movement feel (accel/decel, anim matches speed, landing, dust, footsteps, iPad touch).

## [math] Calm-spot math (Run 143, math agent)
Payton: lots of math, but only in calm spots, never mid-fight, never every single time.
Found: the quiz sheet (FightOverlay + makeProblem/answersMatch in math.ts, graded there) is reused as is; only
the places that open it change. Before this run EVERY talk, EVERY house door and EVERY backpack open asked a problem.

Plan (each a small commit):
1. `src/game/mathSpots.ts`: `canAskMath()` central guard (no aggro foe, no live foe within 20 m, no boss, no
   cutscene/flyover, not on the horse, no quiz/talk/combat/dinner already open) + a global gap between optional
   prompts. Save field `mathSpots` { signs, doors, at } (missing in old saves = empty).
2. SIGNS: sign text shows blurred (CSS blur) with "Solve to read"; one right answer and that sign stays sharp for
   good (saved by sign id). Unsafe spot = the sign just reads plain.
3. TALK: a short problem first only sometimes (met before, not a story person, 1 in 3, same person at most once
   per 10 min, global gap). Wrong or closed still goes on to the talk. No damage.
4. DOORS: town house doors ask once per door, then stay open (saved). Your home and the shop never ask. Foes near =
   no problem. No damage for a wrong answer.
5. BACKPACK: opens straight away. Sometimes offers a skippable bonus problem for 5 rupees (cooldown).
6. FREE HEART: hurt and calm = "Solve for a free heart" (backpack card + a small button). Right = 1 heart. Cooldown.
Run 143 result (probe _r143math.mjs desktop 1280x800, sheets screenshots/run143/sheet-*.jpg):
- DONE+TESTED signs: readable notes/signs (kind note|sign; the meadow has notes, no "sign" kind) open blurred (CSS blur 7px) with "Solve to read" / "Walk away" (48 px, 16 px); one right answer = sharp and saved in mathSpots.signs; second read has no problem.
- DONE+TESTED talk: problem first only for met, non-story people, 1 in 3, same person 10 min, global 45 s gap (probe forces the dice); 2 wrong answers still open the talk, no damage; cooldown checked.
- DONE+TESTED doors: first F at a calm house door (cabin) asks once, wrong costs no hearts, solved = saved, next time it just opens. oak4 has a timesprout 7 m from its door, so it never asks (fight test).
- DONE+TESTED backpack: opens straight away; bonus card (50% after a 4 min gap, +5 rupees, Skip) -> 695 -> 700, not offered again right after.
- DONE+TESTED free heart: card in the backpack + small field button when hurt and calm 3 s (3 min cooldown); right answer 120 -> 124 hp (1 heart). Probe's 9 s wait for the button was too short under swiftshader (button seen in the shot); now 30 s.
- TESTED fight: foe within 20 m -> canAskMath false, no heart button, backpack with no offer, door with no problem.
- TESTED saves: _r143save.mjs (mathSpots survives save/reload; a file without it loads empty); qa-save-roundtrip RESULT ok.
- OPEN: iPad run of the probe not finished (the touch Talk button tap hung under swiftshader; buttons measured 48 px / 16 px on desktop only). Books (brief16 s17) are secrets.tsx one-line finds, not the talk box: not blurred.
- NOTE: old probe _r21math.mjs expects "the lock bites" (hp drop) on a wrong door answer; that is gone on purpose.
Run 143 follow-ups:
- FIXED 2f862e8: the spawn (14,-58) "foe near" was timesprout meadow-e0 at (18,-40), a hostile shooter placed inside Oakstead. In the village no foe can aggro (WorldCanvas aggro range 0 when you or it are in town), so village foes no longer block math. Foes outside town within 20 m still do (fight test: glyphite meadow-e5 -> blocked).
- DONE 900ee06: stones and wells offer an optional bonus problem (5 rupees, 3 min cooldown, the talk stays open). Backpack Skip now hides only the bonus.
- FIXED 16c6701: the new feedback lines were dropped by the companion.ts whitelist; added.
- TESTED _r143b.mjs desktop + iPad 1024x768 touch (page.touchscreen.tap): ALL PASS 15/15 (sheet-ipad.jpg, sheet-village-stone.jpg). _r21math.mjs updated to the no-heart-cost door rule: ALL PASS.

### 20 Brief 17 [world] (Parts 2, 4, 5, 11, 14, 18, 20, 21, 23, 24, 28), look/visual first
- OPEN (camera, P2 "check from the gameplay camera"): follow camera swings top-down near slopes/trunks (seen run148 probe). Check whether players see it; fix if real.
- OPEN (P2/P28 defect hunt): from the gameplay camera, walk Sun Meadow, Oakstead, castle approach, forest, caves; list floating/intersecting props, gaps, flat-should-have-depth, repeated stamps, odd colours; fix the worst first.
- OPEN (P4 Sun Meadow): castle reads as important from afar; small gardens, gates, laundry lines, low stone walls, carts; winding footpaths.
- OPEN (P4 village): clear streets, varied roof heights/chimneys, a gathering space, small secrets.
- OPEN (P4 castle): towers/battlements/flags/beams; no featureless cubes. P4 boundaries: natural-feeling barriers, collision.
- OPEN (P4 caves/entrances): rock framing, wooden supports, moss/roots; never a black void on transition.
- OPEN (P5): grass not a flat carpet (clumps/variety, not through floors/rocks); flowers along paths; denser forest edges; a few landmark trees; cut grass (blade-contact, sound, particles, no ugly holes, one reward per patch); bushes rustle.
- OPEN (P11): dungeon moods differ (damp/hot/dark/ancient); water surface distinct, shorelines; torches/embers; darkness readable.
- OPEN (P14): books (some cross covers, others patterns/emblems/titles); a peaceful chapel or roadside memorial if one fits; ruins with clues. (Graves + knight memorial done run 149.)
- OPEN (P18): clue-led secrets (behind waterfall, under bridges, unusual tree, suspicious wall) with a clear rhythm; nothing critical behind an obscure secret.
- OPEN (P20): lighting audit per region (warm fields, cool mysterious places, no grey fields/metal-looking wood/harsh black shadows), times of day.
- OPEN (P21): waterfall mist, subtle collectible sparkle, particles that clean up, no z-fighting/transparency sort errors.
- OPEN (P23): props hovering/sinking, chests in walls, horse through buildings, collider sizes.
- OPEN (P24): iPad perf: per-frame allocations, undisposed resources; measure before cutting.
- Brief 18 [world] (overlaps 16/17): varied trees per region; trees planted properly in the ground; flower clusters; castle hill with a strong silhouette, a destination; small lived-in details that serve the atmosphere (no clutter); little paths that lead somewhere; water you can't walk through; camera around trees, walls and doorways (Run 150 camTerrain: cliff faces + no top-down pitch).
- PRIORITY (Payton, run 151): "way too glitchy, people going through things, people hiding me, it's all cluttery". 1) declutter Oakstead/spawn/plaza/Sun Meadow/castle approach from the gameplay camera; 2) camera top-down/jitter, props+trees between camera and hero fade (NPCs: other executor); 3) iPad hitches (shader compiles, GC, fogCull swaps, LOD pops), frame times before/after.
- [npc] STOPPED 10/19 11:39 (usage pause): actors.tsx has UNCOMMITTED, unverified stuck-villager work (detour commit/flip/park + npcGoal). _r150stuck.mjs: 6-7 villagers stuck >=15 s (oak4, oak5, rook, oak1...); crowd within 15 m: spawn avg 0.2-0.7 (max 3), square avg 5.4 (max 8). Next: re-run TAG=after3, then sparks (Flame: 8 per fire x3 -> 3 smaller; _r150spark.mjs ready).
