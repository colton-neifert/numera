# Numeria Enemy Compendium (Run 177)

Source: Payton's concept sheet `screenshots/run177/enemies/compendium.png` (7 rows × 11 = 77 cards).
Every foe below has an **original Numeria name** (no Nintendo names). The "Sheet card" column is only the label
printed on the concept sheet, kept so we can find the card again.

Status key: **EXISTS** = already in the game before this run (mapped, not rebuilt) · **AMBIENT** = peaceful animal,
not an enemy · **BATCH n** = built this run in batch n (see `screenshots/run177/enemies/batchN.png`) ·
**PLANNED** = not built yet · **SKIPPED** = Payton asked us not to build it.

Payton's rules: rounded, chunky, readable shapes like the sheet; bloodless (defeats are a poof of leaves / dust /
sparkles / bubbles with drops); every foe has idle / move / attack / hit / defeat animation and an OoT-like weakness;
iPad-safe (shared geometry + one shared vertex-colour material per species; only foes near the hero are drawn).

## Already in the game (audit)

| In-game foe | Where | Notes |
| --- | --- | --- |
| Gray Fang (`plusling`, `grayfang`) | all over Oakstead Field | the wolf; rear-up swipe + growl |
| 24 regional Fangs (Forest, Fire, Ice, Shadow, Golden, Stone, Poison, Desert, Water, Wind, Lightning, Crystal, Armored, Spiked, Mini, Giant, Winged, Stealth, Horned, Aqua, Berserker, Camouflage, Spectral, Cursed) | field landmarks per region | `fangTypes.ts`; wolf variants |
| Snow Fang (`umbral`) | the frozen north | wolf |
| Green Fang (`greenfang`, sword variants) | the jail / dad battle | lizard warrior (claws / sword) |
| Grove / Stone / Ash / Bog / Waste Lizard (`timesprout`, `glyphite`, `emberling`, `driplet`, `sandwight`) | field + dungeons | lizard warriors (spear / sword / claw) |
| Lizard King (`nag` / `remainder`), Temple Warden, Last Shadow | bosses | |
| Thorn Pod | Sun Hollow (forest temple) | seed-spitting plant turret; shield reflects the seed |
| Vine Creeper | Sun Hollow | slow vine snake, one cut |
| Ember Bat | Ember Crater (fire temple) | fire bat, one cut, ash poof |
| Drift Jelly | Reed Crypt (marsh) | floating jellyfish, zaps; sword / hook pops it |
| Bosses: Thornmantis, Brinecoil, Ashmaw, Veyr | dungeons | owned by the boss agent, not touched here |
| Village / farm hens + the angry hen swarm | Oakstead | ambient; swarm after many slashes |
| Sheep, the horse, lonely cow, ground birds | Oakstead / field | ambient |

## Full list (sheet → Numeria)

| # | Sheet card | Numeria name | Status | Region | Weakness / how to beat it |
| --- | --- | --- | --- | --- | --- |
| 1 | Chicken | Village Hen | AMBIENT (exists) | Oakstead | peaceful; walk up and pick it up |
| 2 | Angry Chicken | Hen Swarm | AMBIENT (exists) | Oakstead | comes only after you slash hens many times (6 hits); run or wait it out |
| 3 | Cucco | Snowcomb Hen | AMBIENT (exists, white hen look) | Oakstead | peaceful |
| 4 | Wolf | Gray Fang | EXISTS | Oakstead Field | sword; flinches when you shield its pounce |
| 5 | Wild Boar | Tuskrump | BATCH 1 | Green Vale meadows | charges in a straight line; side-step or shield it and it stuns itself, then cut |
| 6 | Raptor | Dashclaw | BATCH 3 | Stoneback foothills | darting pecks; hit it as it lands from a leap |
| 7 | Lizalfos | Green Fang / Grove Lizard | EXISTS | field + jail | parry, cut after its swing |
| 8 | Lizalfos Archer | Reedscale Archer | BATCH 6 | Silverrun banks | shield the arrows, close the gap |
| 9 | Keese | Flitwing | BATCH 1 | caves, woods at night | one cut / arrow / slingshot |
| 10 | Blue Keese | Frostwing | BATCH 1 | the frozen north | one cut; its touch chills (slows you briefly) |
| 11 | Red Keese | Cinderwing | BATCH 1 | Fire mountain | one cut; a hotter sting |
| 12 | Scorpion | Stingtail | BATCH 2 | the buried dunes | tail strike from the front; hit the back |
| 13 | Giant Ant | Grit Ant | BATCH 2 | the buried dunes | sword |
| 14 | Beetle | Shellbug | BATCH 2 | Whisperwood | flips on a shield bash, then cut its belly |
| 15 | Iron Beetle | Ironback Beetle | BATCH 4 | Stoneback mines | bombs crack the shell |
| 16 | Spider | Webskitter | BATCH 2 | Whisperwood | sword |
| 17 | Giant Spider | Broodweaver | BATCH 4 | Whisperwood hollows | shoot its glowing eye, then cut |
| 18 | Snake | Hisslet | BATCH 2 | Green Vale tall grass | sword |
| 19 | Giant Snake | Coilcrusher | BATCH 4 | swamp | hit the head when it rears |
| 20 | Turtle | Snapshell | BATCH 4 | Silverrun | flip with a shield bash / bomb |
| 21 | Giant Turtle | Boulderback | BATCH 4 | Silverrun lake | bomb under it, cut the belly |
| 22 | Craw | Rookbeak | BATCH 2 | Oakstead farms, ruins | swoops; cut or shoot |
| 23 | Bokoblin | Grubgob | BATCH 1 | Green Vale camps | club swing has a wind-up; shield it, then 3 cuts |
| 24 | Moblin | Hogbrute | BATCH 3 | the gray fortress | big pig-goblin with a spear; dodge the thrust, hit its back |
| 25 | Stalfos | Rattlebones | BATCH 3 | graveyard, ruins | it blocks; cut after its jump attack; falls apart into bones (no gore) |
| 26 | Stalfos Archer | Rattlebones Archer | BATCH 6 | ruins | shield arrows |
| 27 | Darknut | Gloomknight | BATCH 6 | castle dungeons | armour pieces fall off as you hit; go behind it |
| 28 | Like Like | Gulpblob | BATCH 5 | caves | gulps your shield; cut it fast to get it back |
| 29 | Wallmaster | — | **SKIPPED** (Payton) | — | not built unless Payton asks |
| 30 | Dodongo | Cragmaw | BATCH 6 | Fire mountain | feed it a bomb when it opens its mouth |
| 31 | Dodongo Jr. | Cragpup | BATCH 6 | Fire mountain | sword or bomb |
| 32 | Deku Baba | Snapvine | BATCH 1 | Green Vale + Whisperwood | it lunges to bite; cut it when it stretches out (or shield, then cut); leaves a stick |
| 33 | Poe | Lanternwisp | BATCH 5 | the quiet street, graveyard at night | only visible in its lantern glow; cut the lantern |
| 34 | Deku Scrub | Thorn Pod | EXISTS | Sun Hollow | shield reflects the seed |
| 35 | Skulltula | Hangspinner | BATCH 4 | caves, tree hollows | turns its back after a drop; hit the soft back |
| 36 | Gold Skulltula | Gilded Hangspinner | BATCH 6 | hidden walls | collect its golden token |
| 37 | Bubble | Glimmerbub | BATCH 7 | dungeons | shield it to knock out its glow, then cut |
| 38 | Wizzrobe | Hexrobe | BATCH 7 | Oddwick ruins | teleports; hit it right after it reappears / reflect its spell |
| 39 | Dark Wizard | Duskmage | BATCH 7 | castle dungeon | reflect its dark orb with the shield |
| 40 | ReDead | Shambler | BATCH 5 | the quiet street | slow, freezes you with a moan (no gore; mossy, clay look); hit from behind |
| 41 | Dead Hand | — | **SKIPPED** (Payton) | — | removed from the list |
| 42 | Gibdo | Wrapwalker | BATCH 7 | the buried dunes tomb | fire unwraps it, then cut |
| 43 | Mummy | Tomb Shuffler | BATCH 7 | the buried dunes tomb | slow; sword or fire |
| 44 | Iron Knuckle | Ironhulk | BATCH 7 | the gray fortress | huge axe sweep; hit after the swing, armour falls away |
| 45 | Wolfos | regional Fangs (Shadow Fang etc.) | EXISTS | per region | wait for the pounce, cut its back |
| 46 | Tektite | Hopplegs | BATCH 1 | Stoneback / rocky meadows | it hops at you; cut it while it is landed |
| 47 | Tektite (Red) | Ember Hopplegs | BATCH 1 | Fire mountain foothills | hops farther and faster |
| 48 | Lantern Fish | Glowgulper | BATCH 8 | deep lake | hit the lure light |
| 49 | Fish | Snapfin | BATCH 8 | Silverrun | jumps at you from the water; cut mid-air |
| 50 | Stinger | Needlewasp | BATCH 3 | flower meadows | dives with its stinger; shield, then cut |
| 51 | Armos | Stonesentry | BATCH 5 | the first road (statues) | wakes when touched; hit its back gem |
| 52 | Armos Knight | Sentinel Knight | BATCH 8 | ancient road | arrows in the eye gem |
| 53 | Giant Masked Man | Masked Colossus | BATCH 8 | ruins | knock the mask off with a bomb / arrow |
| 54 | Mask Moblin | Masked Grubgob | BATCH 5 | goblin camps | knock the mask off first |
| 55 | Pirate | Gullbrig | BATCH 8 | the lost island docks | parry, cut |
| 56 | Rope | Ropesnap | BATCH 3 | tall grass | darts straight at you when you line up; side-step |
| 57 | Bombchu | Fuse Mouse | BATCH 8 | the old machine | runs along floors; let it hit a wall |
| 58 | Bomb Flower | Blastbloom | BATCH 9 | Fire mountain, caves | pick it and throw it (a plant, not a foe) |
| 59 | Mini Bomb | Bomblet | BATCH 9 | the old machine | kick or cut it away before the fuse ends |
| 60 | Fire Keese | Ember Bat | EXISTS | Ember Crater | one cut |
| 61 | Flame Chuchu | Blaze Jelly | BATCH 9 | Fire mountain | wait for the flame to go out, then cut |
| 62 | Ice Chuchu | Frost Jelly | BATCH 9 | the frozen north | fire, then cut |
| 63 | Water Wizzrobe | Tidemage | BATCH 9 | Silverrun temple | reflect its water orb |
| 64 | Earth Wizzrobe | Stonemage | BATCH 9 | Stoneback | hit it while it raises rocks |
| 65 | Tornado | Whirlgust | BATCH 10 | windy hills | can't be cut; pull it apart with the hookshot / dodge |
| 66 | Peahat | Buzzblade Bee | BATCH 5 | flower meadows | hit it when it lands to rest |
| 67 | Bubbles | Bubble Clutch | BATCH 10 | marsh | pop the bubbles one by one |
| 68 | Zora | Finfolk Raider | BATCH 10 | Silverrun | fish-man; hit when it surfaces |
| 69 | Zora Warrior | Finfolk Spearman | BATCH 10 | Silverrun | shield its spear, cut |
| 70 | Moosh | Meadow Cow | AMBIENT (lonely cow exists) | Oakstead farms | peaceful |
| 71 | Jellyfish | Drift Jelly | EXISTS | Reed Crypt | sword / hook pops it |
| 72 | Thorny | Brambleback | BATCH 3 | Whisperwood | spines out = don't touch; hit when spines go in |
| 73 | Plant Golem (moss) | Mossgolem | BATCH 10 | Whisperwood | fire, or hit the glowing core |
| 74 | Plant Golem (stone-leaf) | Thornhulk | BATCH 10 | Whisperwood deep | hit the core |
| 75 | Rock Golem | Rubblehulk | BATCH 11 | Stoneback | bombs |
| 76 | Stone Talus | Cairn Titan | BATCH 11 | Stoneback summit | climb / bomb the glowing ore on its back |
| 77 | Volcanic Golem | Magmahulk | BATCH 11 | Fire mountain | ice / cool it with water, then bombs |

Totals: 77 cards · 2 skipped (Wallmaster, Dead Hand) · 75 kept · see the batch log below for what is built.

## Batch log

| Batch | Foes | Commit | Notes |
| --- | --- | --- | --- |
| 1 | Tuskrump, Flitwing/Frostwing/Cinderwing, Grubgob, Snapvine, Hopplegs/Ember Hopplegs | `7c42655` | mounted in meadow via CompendiumFoes; shots `enemies/b1/` |
| 2 | Stingtail, Grit Ant, Shellbug, Webskitter, Hisslet, Rookbeak | `d262c92` | shots `enemies/b2/` |
| 3 | Hogbrute, Rattlebones, Needlewasp, Ropesnap, Dashclaw, Brambleback | `a4ca955` | shots `enemies/b3/` |
| 4 | Ironback Beetle, Snapshell, Boulderback, Coilcrusher, Broodweaver, Hangspinner | `bffe126` (+ z-target `641ddae`) | shells / coils / hangers; shots `enemies/b4/` + `batch4.png` |
| 5 | Masked Grubgob, Stonesentry, Lanternwisp, Buzzblade Bee, Gulpblob, Shambler | `467e332` | scary from the start; shots `enemies/b5/` |
| 6 | Reedscale Archer, Rattlebones Archer, Gloomknight, Cragmaw, Cragpup, Gilded Hangspinner | `d8476c1` (+ models `4bd08c4`) | archers + knight + dodongos + gold spider; shots `enemies/b6/` + `batch6.png` |
| 7 | Glimmerbub, Hexrobe, Duskmage, Wrapwalker, Tomb Shuffler, Ironhulk | `61dcc76` (+ models `3c6a045`) | skull-bubble, casters, tomb walkers, iron axe; shots `enemies/b7/` + `batch7.png` |
| 8 | Glowgulper, Snapfin, Sentinel Knight, Masked Colossus, Gullbrig, Fuse Mouse | `d0f8a42` (+ models `0729363`) | fish, statue knight, colossus, pirate, bomb-mouse; shots `enemies/b8/` + `batch8.png` |
| 9 | Blastbloom, Bomblet, Blaze Jelly, Frost Jelly, Tidemage, Stonemage | `65051e4` (+ models `507119f`) | bomb-plant, mini-bomb, fire/ice jellies, water/earth casters; shots `enemies/b9/` + `batch9.png` |
| 10 | Whirlgust, Bubble Clutch, Finfolk Raider, Finfolk Spearman, Mossgolem, Thornhulk | `838f10c` (+ models `e7fcd4b`) | tornado, bubbles, fish-folk, plant golems; shots `enemies/b10/` + `batch10.png` |
| 11 | Rubblehulk, Cairn Titan, Magmahulk | `78266b8` (+ models `45a65a3`) | rock/talus/volcanic golems; shots `enemies/b11/` + `batch11.png` |

## Scary pass (Payton: "scary, not cute")

Every foe: narrowed glowing slit eyes under heavy angry slanted lids (foeGeo `eye()`), no catchlights. Batch 1-3: red/yellow glares, bigger tusks and fangs, one-eyed Hopplegs, hunched brutes, Hisslet/Ropesnap fangs, Brambleback snarl. Commits `53e2f9d`, `92e824f`. Side-by-sides: `enemies/batch1.png`, `batch2.png`, `batch3.png` (sheet card | 3/4 front | in action).
