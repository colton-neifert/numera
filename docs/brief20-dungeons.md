# Brief 20: dungeon progression rework (design)

Status: DESIGN ONLY (Run 161). This doc changes no game code. It fits Payton's request into the story, worlds and
saves that already exist. Kid-safe: no spoilers past the three jewels, bloodless fights, no religious imagery,
no made-up scripture. The villain is only ever "the Fallen King" (that is what the prologue already calls him).

Concept images (original procedural Three.js renders in the game's look, made for this doc):

- `screenshots/run161/boss-concepts.png`: the three bosses on one sheet, with labels
- `screenshots/run161/boss-wolf.png`, `boss-serpent.png`, `boss-mantis.png`: one image per boss
- `screenshots/run161/dungeon-order.png`: the jewel road, in order
- To re-render: `screenshots/run161/boss-lab/` (static page + `bosses.js`), `screenshots/_r161bosses.mjs`, `screenshots/_r161sheet.py`

---

## 0. What Payton asked for (cleaned up)

1. The rock cave entrances in the field look weird. They shouldn't all be there, or open, at the start.
2. Dungeons go IN ORDER. You only hear about a dungeon, and can only get in, after you finish the one before it.
3. Start: in Oakstead you get your sword and shield, and then you can leave. You go into a small area where a man
   talks to you. You walk in, the game walks you to him, and he starts talking on his own. He tells you about the
   first gem and a puzzle it unlocks. Then the ground opens (a real black hole, not grass) and you fall into dungeon 1.
4. You can't get out of a dungeon until you've fought enemies, solved puzzles and earned gold and chests. Each dungeon
   gives ONE new weapon or item and ends with a BIG, SCARY boss (for example a huge four-legged wolf beast).
5. Order: 1) FIRE jewel (lava; jumping in hurts). 2) WATER (water everywhere; swim, plus land to climb onto; puzzles).
   3) FOREST temple (jungle). More can follow.

## 1. What already exists (kept)

Read for this doc: `src/game/story.ts`, `content.ts` (WORLD_META, GEM_TEMPLE, worlds), `store.ts` (`worldUnlocked`,
`clearWorld`, `grantGem`, `placeGem`), `relics.ts`, `hearts.ts`, `dialogue.ts`, `askHint.ts`, `hint.ts`, `songs.ts`,
`world3d/village.tsx` (TEMPLE_GATES, SECRET_MOUTHS, ARC_MOUTHS, GateArch, SealedCrag, `worldGateOpen`),
`world3d/caveMouth.tsx`, `realms.ts`, `forestPocket.tsx`, `deepwood.tsx`, `dungeon.tsx`, `dungeonLayout.ts`,
`cavernDungeon.tsx`, `puzzles.ts`, `years.tsx`, `WorldCanvas.tsx` (gates, exits, sleep, chest grants),
`docs/story-proposal.md`, `docs/numeria-master-checklist.md`, `docs/qa-playthrough.md`, and the queue notes.

Story canon, unchanged:

- The prologue: the green country, the door asleep under the castle, the THREE JEWELS (Sun, Fire, Water) that are
  really its lock, the oak's rule ("Be kind. Tell the truth. Leave sleeping doors alone."), the boy who wanted a crown
  and stole the jewels (the Fallen King), the last green leaf pointing at you.
- The battle cutscene with the hero's dad. What happened to him is still Payton's open question. This plan does
  not answer it.
- The THREE-YEAR TIME SKIP: plant a seed, sleep in your own bed, and `quests.years` becomes 3. The villagers then
  talk as people three years older (`hearts.ts`, `dialogue.ts`), the years kid is grown up, and the garden has grown.
  None of this changes. It still happens whenever the player triggers it, before or after any dungeon. The new NPC
  gets a "three years on" line too (section 3).
- After the jewels: set them in the castle hall altar (`KEEP_ALTAR`, `placeGem`), then the castle story and the later
  lands continue exactly as now. This doc stops at the altar (no spoilers).

What changes: the ORDER of the three jewel temples, how you hear about and get into each one, and what is inside.

| Jewel | Today | New order | World id (kept for saves) | Name shown |
|---|---|---|---|---|
| Fire (ruby) | Cinder Pit, opened at the "sealed crag" with the Song of Storms | **1st** | `crater` | Cinder Pit (Fire Temple) |
| Water (sapphire) | Reed Crypt, the "wet mouth" by the pond | **2nd** | `marsh` | Reed Crypt (Water Temple) |
| Sun (emerald) | Sun Hollow, the stone-wolf "dark mouth" east of the keep road (first today) | **3rd** | `cavern` | Sun Hollow (Forest Temple) |

Why Sun Hollow becomes the forest temple: it keeps all three jewels (so the castle altar, the beacons, the ceremony
and every save still work), it keeps the biggest hand-built dungeon (the four-mouth hub, wings and shortcut suit a
3rd dungeon), and the Sun Jewel deep in a sunlit jungle under Mossy Hollow fits the name. Green Forest (`grove`)
stays a later land, as now.

---

## 2. Story beats (what Payton sees)

1. **Oakstead.** Ash trains you and gives you the sword (as now, `AshHall`). Right after the sword lesson he also hands
   you the wooden heater shield with the Oakstead emblem (the shield that exists, `DekuShield`). "Sword and shield.
   Nobody leaves Oakstead with half a kit."
2. **Leaving.** Without both, every way out of Oakstead stops you with a friendly line (Ash or a fence gate:
   "Not without a sword AND a shield, {name}."). With both, the north road out of town leads into a narrow rock
   gap, into **Waystone Hollow**.
3. **Waystone Hollow.** A small round clearing walled in by tall tan cliffs (the brief 19 / OoT cliff look). In the
   middle stands the **Waystone**, a tall carved stone with three empty rings. Two old stone wolves (the statues
   from today's Sun Hollow mouth, moved here) sit beside it. A campfire, a bedroll, and a man: **Garrow the Waykeeper**.
4. **Auto-walk.** As you step in, the game takes the controls and walks you up to Garrow. He stands and talks first
   (section 4).
5. **The puzzle.** The Waystone is a lock puzzle: three rings, one for each jewel. Garrow explains that the stone can
   feel only ONE jewel at a time, and the nearest is the Fire Jewel, right under your feet.
6. **The fall.** The Waystone glows red, the ground shakes, cracks race around you, and the ground falls away into a
   real black shaft. You drop. Fade. You land on a pile of soft ash in the Cinder Pit (section 5).
7. **Fire Temple.** No way back up. Fight, solve, open chests, find the BOMB BAG, beat **Ashmaw, the Cinder Wolf**.
   Take the Fire Jewel. The round stone you're standing on rises up the shaft, back into Waystone Hollow.
8. **Ring one lights.** Garrow cheers. The Waystone now feels water: "the village pond. Look for the swirl." Only now
   does a whirlpool appear in the pond south of Oakstead. The Hollow's far gap opens onto the field.
9. **Water Temple.** Dive into the swirl. Swim, climb, solve. Find the HOOKSHOT. Beat **Brinecoil, the Tide Serpent**.
   Take the Water Jewel. A water spout lifts you out of the pond.
10. **Ring two lights.** The Waystone's beam points home. Garrow: the stone feels sunlight deep in the woods past your
    own tree, in Mossy Hollow, where old roots have been shut for years. Only now do the roots there open.
11. **Forest Temple.** A jungle under the trees. Find the BOW. Beat **Thornmantis**. Take the Sun Jewel.
12. **All three rings light.** Garrow: "That is the lock, {name}. Take the jewels to the castle. The altar in the great
    hall has three holes." From here the existing castle story continues unchanged.

Spoiler rule for Payton-facing text: name only the three jewels, the temples and their bosses, Garrow, the
Waystone, and "the Fallen King". Never anything past the altar.

## 3. Garrow the Waykeeper (NPC) and his lines

Look: an older traveller, broad and calm, grey beard, a long brown travelling coat with a green scarf, a walking staff
with an iron cap, a satchel. He's built on the real villager rig (`npcBody` / `N64Person`, like every villager since
the placeholder sweep), never a box body. He sits on a log by the fire, stands when you arrive, and gestures at the
stone. Name check: no NPC is called Garrow today.

Lines (short, plain words; one line per box; `{name}` is the hero's name). Lines marked OPTIONAL are Payton's call.

**First meeting (auto-starts after the walk-in):**

1. Garrow: "There you are, {name}. Sword on your back. Shield on your arm. Good."
   (if `quests.years >= 3`: "There you are, {name}. Three years, and look how tall you got.")
2. Garrow: "I'm Garrow. I keep the Waystone."
3. Garrow: "See the three empty rings? Long ago, three jewels sat in them. Sun. Fire. Water."
4. Garrow: "Together they are a lock. They keep the door under the castle asleep."
5. Garrow: "A boy who wanted a crown stole them. He hid each jewel deep in the ground, with a beast to guard it."
6. Garrow: "The Waystone is the puzzle that finds them. But it can only feel one jewel at a time."
7. Garrow: "Right now it feels fire. Close. Very close."
8. Garrow: "Under us, in fact. Right under your feet."
9. (rumble; the stone glows red) Garrow: "Ah. It feels you too. Hold on to that shield!"
   OPTIONAL extra before line 9: "I stood in the line with your father, a long time ago. He'd be glad you have that shield."
   (This only says Garrow knew him. It does not say what happened to him.)

**When you rise back up with the Fire Jewel:**

1. Garrow: "{name}! You came back up! And you've got the Fire Jewel!"
2. Garrow: "Look, the first ring is lit. Feel that? Warm."
3. Garrow: "Now the stone feels water. The pond south of Oakstead. Look for the swirl."
4. Garrow: "Water is tricky. Swim when you have to. Climb out when you can."
5. Garrow: "The gap behind me is open now. The whole field is yours."

**Talking to him again before the Water Temple is done:** "The pond, {name}. The swirl in the middle. Jump right in."

**After the Water Jewel (he's at the Waystone; the beam leads you back to him):**

1. Garrow: "Two rings! Fire and water. You're getting good at this."
2. Garrow: "Now the stone feels sunlight. Deep in the woods, past your own tree."
3. Garrow: "Mossy Hollow. The old roots there have been shut tight for years. Not anymore."

**After the Sun Jewel:**

1. Garrow: "Three rings. The Waystone is whole. That's the lock, {name}."
2. Garrow: "Take the jewels to the castle. The altar in the great hall has three holes. You know what to do."
3. Garrow: "And {name}? The oak's leaf looked greener this morning."

**Idle (any other time):** "Kind, true, and brave. That's the whole trick." / "The fire's warm if you want to sit."

Rumor lines so the world agrees with Garrow (one line each, swapped in only once the matching `heard_` flag is set):

- Cole / Wren (they talk about the old "dark mouth east of the keep road" today): "There's a man camping in the rock gap
  past the north road. Old stone in there too."
- Nora or Fern by the pond, after `heard_marsh`: "The pond's been swirling since this morning. Round and round."
- Pip or Bram, after `heard_cavern`: "The roots in Mossy Hollow moved. I saw it. Well. I heard it."
- `askHint.ts` / `hint.ts` / `companion.ts`: every "Ask Cole... dark mouth", "sealed crag... Song of Storms" and
  "Sun Hollow first" line gets replaced by a hint for the NEXT dungeon only (section 8, phase 2).

---

## 4. The auto-walk cutscene

Trigger: the first time the hero is inside Waystone Hollow with `quests.wayMet < 1` (any save, old or new).

1. **Lock input** (the same freeze the log tunnels use: `live.tunnel` with a `walk` phase in `forestPocket.tsx`).
   Add a small `live.cine = { kind: "waystone", t, phase }` so HUD buttons hide and touch input is ignored.
   Letterbox bars slide in (thin, 6% each, no flashing).
2. **Camera:** a fixed wide shot from behind the hero, high enough to show the clearing, Garrow and the stone, then a
   slow 2.5 s dolly to a two-shot (hero left, Garrow right, Waystone behind). Keep it outside the cliffs (`camTerrain`).
3. **Walk:** the hero walks at normal walk speed along a straight line to MARK (2.4 m in front of Garrow), then turns to
   face him (yaw ease 0.4 s). Garrow stands up from the log as you get near (0.8 s), raises a hand.
4. **Talk:** the dialogue box opens on its own with line 1. Tap / A / click to go on (no choices, so a kid can't pick
   wrong). The camera cuts to a gentle over-the-shoulder for lines 3 to 8.
5. Then the fall sequence (section 5) starts on its own.

Skip: the first time, none. Each later time (replays or a new file on the same device) a "Skip" button shows after 1 s.
iPad: no extra lights or post effects; letterbox is two HUD divs; all text uses the existing talk UI.

## 5. The fall through the hole

Built in Waystone Hollow with real geometry, not a decal:

- The clearing floor has a round "plug" in the middle (r 2.6 m, where MARK is), cut into 7 to 9 wedge-shaped ground
  pieces with grass on top and dirt sides, sitting over a real shaft: an open cylinder of dark rock, 14 m deep,
  black at the bottom, with an orange ember glow far down (no light source, just a vertex-colour fade).
- **0.0 s** rumble: camera shake (small, 0.15 m, low frequency, capped for iPad), dust puffs, the Waystone's first ring
  glows red, Garrow stumbles back.
- **0.8 s** cracks: glowing-orange crack lines grow out from the hero's feet across the plug (an animated decal that
  fades in 0.6 s).
- **1.6 s** the wedges drop one by one (gravity, slight spin), so you see actual black under the hero, not grass.
- **2.0 s** the hero falls: arms up, a falling pose, a short yell (the swing-yell voice family, quiet). The camera stays
  at the rim looking down for 0.6 s, then cuts inside the shaft looking UP as the hero drops past and the circle of
  daylight shrinks. Wind whoosh.
- **3.2 s** fade to black (0.5 s). Load `crater`.
- **Landing:** fade in on room 0 of the Cinder Pit. The hero lands crouched on a soft ash heap (puff, no damage) under
  a narrow shaft of daylight from far above. Banner "Cinder Pit". The objective line: "Find the Fire Jewel."

After the first fall, the plug is gone for good: Waystone Hollow keeps an open shaft with a ring of stones and a rope
rail around it. Jumping in again (only while `crater` is unlocked) replays only the short drop (fade, land).

---

## 6. Gating and flags for every entrance

Rule for everything in the field: **a dungeon entrance is not drawn and has no collision until you have heard about
it.** No more sealed rock crags waiting around, and no "Sealed. Not yet." hint. When it opens you see it happen.

| Entrance today (where) | What happens to it | Heard from | Appears when |
|---|---|---|---|
| Sun Hollow stone-wolf mouth, `CaveMouth`, (22.6, 9.4) east of the keep road | REMOVED. Its two stone wolves move to Waystone Hollow. The new Oakstead north-road gap into the Hollow goes in near here (exact spot set in phase 3 by an exits survey). | everyone in Oakstead points you north | always (it's the start), but only walkable with sword + shield |
| Fire: "sealed crag" `SealedCrag` / crater `GateArch`, (172, -104) | REMOVED from the field. The only way in is the Waystone Hollow shaft. The Song of Storms keeps its other uses; its crag-opening branch in `songs.ts` is retired. `quests.bombRock` is left in saves, unused. | Garrow (meeting) | `quests.wayMet >= 1` |
| Water: "wet mouth" marsh `GateArch`, (-84, -176) | REMOVED. New entrance: a whirlpool in the middle of the village pond, `POND` (-104, -176). Swim or jump into the swirl: it spins you down, fade, Reed Crypt. | Garrow, after the Fire Jewel | `heard_marsh` (or `crater` cleared) |
| (none today) Mossy Hollow, deepwood glade `moss` | NEW: a giant root arch in the glade's wall, shut tight (a solid wall of roots) until heard; then the roots unwind (4 s cutscene, creak, leaves fall). Walk in, down a root stair, fade, Sun Hollow. | Garrow, after the Water Jewel | `heard_cavern` (or `marsh` cleared) |
| `SECRET_MOUTHS` grove (-160, -70), ridge (190, -30) | HIDDEN until `worldUnlocked` says their turn has come (after the castle). Then they appear with a short reveal (dust, rocks slide aside) and the story reel that already names that land. | the existing `*_OPEN` story reels | their turn |
| `ARC_MOUTHS` lake, grave, waste, echo, spire, fen, hollow, vault | Same: HIDDEN until it's their turn, then revealed. Later (optional phase 14) each gets its own look instead of the shared rock crag. | existing story reels / later Waystone beams | their turn |
| Oldroot Cave, `realms.ts` MOUTH (-86, -16) | Not a dungeon (an optional cave). KEEP, but put it behind a bombable crack (the existing cracked-wall cue) so it turns up after the Fire Temple gives you bombs. | a villager rumor | bombed open (`smashed`) |
| Sled Hill tunnel, castle entrance, keep altar door | Not dungeon caves. No change. | - | - |

How each "heard" happens, so the player always knows where to go next:

1. Garrow tells you (sets `heard_<world>`).
2. The Waystone fires a soft coloured beam into the sky over the next entrance (blue over the pond, gold-green over
   the home wood), visible from the field. It fades once you're inside that temple.
3. The map (`Hud.tsx` `found_` markers) shows the next entrance only. Today it lists every `found_` temple mouth.
4. One villager rumor line (section 3).

Exits: today non-own temples drop you at the old Sun Hollow mouth (`WorldCanvas` exit code). New exit spots:
`crater` -> Waystone Hollow next to the shaft; `marsh` -> the pond dock (`DOCK`); `cavern` -> Mossy Hollow in front
of the root arch. Faint inside an uncleared temple -> wake at that temple's room 0 (not the village), same hearts
rule as today.

## 7. The three dungeons

All three use the existing room-chain engine (`dungeon.tsx` / `dungeonLayout.ts`: rooms 64 m apart along -z, split
walls with door gaps, doors that need plates, switch, key, key2, boss, pads, eyes, far, shortcut) and the
existing puzzle types (`puzzles.ts`: push stones onto plates, switches, small keys, colour eyes in order, number pads,
murals that state a number rule, torches/bowls in order). It's a math game: every lock still checks a number
idea, and each boss's last hit is a number puzzle (the Rook pattern: `startDoorQuiz(..., "boss")`).

Shared rules for all three:

- **Sealed in:** in a temple you haven't cleared, the walk-out exit and "Leave · F" in room 0 are gone. The way out
  is the boss room's ride up. Once cleared, room 0 has a normal exit again (to come back for missed chests).
- **Gold and chests:** each temple has 6 to 8 chests: a small key, the big (boss) key, the item, a compass, a heart
  container piece, and 2 or 3 gold chests (rupees: 10, 20, 50). Pots and smashed props drop small change. All use
  `payOnce` / `openedChests`, so nothing pays twice.
- **One new item each,** found in a chest about halfway through, then needed to finish: Bombs, Hookshot, Bow.
- **Big boss each:** at least 4x the hero's height, a big health bar, telegraphed attacks, clear "hit me now"
  windows, 2 phases, and a bloodless defeat (it breaks into ash, foam or leaves with a poof, the jewel rises on its
  pedestal, a heart container drops).
- **The jewel's relic still comes with it** (today's rule, `relics.ts`): Fire -> Heat Suit, Water -> Water Suit,
  Sun -> Lantern. That's the existing reward for the jewel, not the dungeon's item.
- Rooms: the Fire Temple should be shorter as the first dungeon (about 9 rooms used of today's 14; phase 6 checks
  saves inside the temple still resume safely).

### 7.1 Dungeon 1: Fire Temple (Cinder Pit, `crater`), item: BOMB BAG

Feel: red-orange rock, lava rivers and pools that glow and bubble, heat shimmer, embers. You can see the lava a long
way down from bridges. Lava is a **hazard you must not touch:** stepping or jumping in hurts (1 heart), and you pop
straight back out onto the last safe ground with a hiss and steam. It can take your last heart (then you wake at
room 0). Near the lava, the existing heat-sting rule (`HEAT`, `inHeat`) still applies until you have the Heat Suit.
The wooden shield chars if fire hits it while raised, but in this first temple it can't burn all the way away (it
comes back to normal after you leave the fire). It can burn away in later fire places, as now.

Layout (rooms from the landing):

1. **Ash Landing.** The ash heap under the daylight shaft. No exit. A mural: "One little fire, then a bigger fire, then
   the biggest." A short tutorial bridge over a lava stream (you can see it hurts: a rock falls in and pops).
2. **Eye of Fire.** Today's crater switch (`fs`). Hit the fire eye with the sword: the first door opens.
3. **Stone Crossing.** Push the two coloured stones onto their plates across a floor with lava gaps (stones fill two
   gaps and make a path). Small key chest on the far side (`fk`).
4. **Bowl Hall.** Light the three bowls in the mural's order (`torches` / `torchOrder`: one flame, two, three).
   Opens the way on. Gold chest (20).
5. **Ember Den (fight).** Ash Lizards (`emberling`, they spit fire) and Gray Fangs. The door stays shut until all are
   beaten. Compass chest.
6. **Bomb Bag room.** A chest on an island in a lava pool, reached by stepping stones that sink if you stand still
   (count the stones: 2, 4, 6 safe ones). **BOMB BAG.** Tess's line changes from "Throw one at the sealed crag" to
   "Bombs! Cracked walls hate them."
7. **Cracked Walls.** Bomb the cracked wall (the existing cracked-doorway cue) for the big key route. A bombable floor
   crack drops you to a lower ledge with a heart piece. A number lock on the big-key chest: "Bomb the walls with 3 cracks
   first, then the one with 5" (counting dots on the walls).
8. **Fire Bridge.** A long bridge across a lava lake. Lava spouts (telegraphed by bubbles) every few seconds; you time
   your run. Ember bats swoop (new small foe, one hit, poof). Gold chest (50) at the end.
9. **Boss door** (big key, gold padlock, today's `boss` door) -> **Ashmaw's arena.**

Enemies: Ash Lizard (exists), Gray Fang (exists), Ember Bat (new, tiny: swoops in a line, one hit).

**Boss: ASHMAW, THE CINDER WOLF** (`screenshots/run161/boss-wolf.png`). A huge four-legged wolf made of cooled lava rock
plates with bright orange cracks between them, a mane of fire down its neck, glowing yellow eyes, stone teeth, and a
fire-tipped tail. About 5 m at the head (the hero is 1.4 m). It's a beast born of the Fallen King's magic, not a
real animal.

Arena: a round basalt island in a lava lake, with four tall rock pillars around the edge.

- **Phase 1 (full to half health)**
  - *Prowl:* circles the edge, always facing you, growling (sound tells you where it is).
  - *Pounce:* crouches low and its cracks flare bright (1.0 s telegraph), then leaps at where you're standing. Roll
    or run sideways. If it lands on a pillar's spot, the pillar crumbles.
  - *Fire breath:* rears its head, mouth glows (0.8 s), then a sweeping cone of fire. Raise the shield (it chars) or
    get behind a pillar.
  - *Weak spot:* when it rears for fire breath, its mouth is open. **Throw a bomb into its mouth.** The bomb
    swallows the fire: its cracks go dark, it falls over for 4 s. Hit the glowing core on its back with the sword
    (climb its tail side, or just slash the core when it's low).
- **Phase 2 (half to zero)**
  - Its mane turns blue-white and it moves faster.
  - *Lava slam:* jumps to the middle and slams down. A ring of lava cracks runs out from it: jump over the ring
    (telegraph: a glowing line traces the ring first).
  - *Ember rain:* howls; embers fall in marked circles (shadows on the floor 1 s before). Not near you on purpose.
  - Same weak spot (bomb in the open mouth, then hit the core), with a shorter window.
- **Finish:** the last time it falls, a number puzzle appears on its core ("Cool the core": a sum or a count from the
  player's grade band, `startDoorQuiz(id, "boss")`). Right = the final hit. Wrong = it shakes free and you try again in
  the next window (no damage for being wrong in this first boss).
- **Defeat (bloodless):** its cracks go dark one by one, it crumbles into a pile of cooling rocks and grey ash with a
  big poof, embers drift up. A heart container. The Fire Jewel rises from the lava on a stone pedestal; take it
  (the existing claim: jewel + Heat Suit, hold-aloft pose). The round floor stone under the pedestal becomes a lift
  and carries you up the shaft into Waystone Hollow (section 2, beat 8).

### 7.2 Dungeon 2: Water Temple (Reed Crypt, `marsh`), item: HOOKSHOT

Feel: blue-green stone halls half full of water, light rippling on the walls, waterfalls, moss, lily pads. Most rooms
are water with stone islands, ledges and walkways: you swim between them and climb out (the ledge climb exists). Deep
water uses the existing breath meter (20 s, gentle; never the last heart) until you get the Water Suit at the end.
Swimming hero, wet-shirt and splash work already exist.

Layout:

1. **Swirl Landing.** You splash down in a round pool under the swirl (now a slow waterfall from far above). Swim to
   the steps. No exit.
2. **Colour Stones.** Today's marsh puzzle: push the two water-coloured stones onto matching plates (`blockSet("w")`).
3. **Floating Path.** Hit the switch (`ws`): wooden platforms rise and float into a line across a deep pool. Small key
   (`wk`).
4. **Three Eyes.** Hit the eyes in the mural's order: "Deep water, then pale water, then the middle blue." (today's
   `eyeOrder`).
5. **Current Room (fight + swim).** A strong current pushes you round a ring channel; Bog Lizards (`driplet`) on the
   islands; Snapjaws (new: shelled crabs, you hit them on their backs) in the shallows. Gold chest (20).
6. **Hookshot room.** The chest sits on a high ledge on the far side of a waterfall. **HOOKSHOT** (it exists:
   `hookshot.tsx`, today a chest in Sun Hollow). Hook targets are gold rings set in the stone.
7. **Hook Crossing.** A gap too far to swim against the current: hook ring to ring over it. Heart piece behind a
   waterfall you can only reach by hooking.
8. **Water Gates (number puzzle).** Three sluice gates with dial numbers; open the ones that add up to the number on
   the wall (e.g. 4 + 5 = 9) and the water level in the next room drops, opening a lower door. Big key chest.
9. **Deep Hall.** Swim down through a flooded corridor (bubbles from vents refill your air; a short, safe swim). Gold
   chest (50).
10. **Boss door** -> **Brinecoil's lake.**

Enemies: Bog Lizard (exists), Snapjaw (new), Drift Jelly (new: slow, floating, bloodless pop; touching it zaps a bit).

**Boss: BRINECOIL, THE TIDE SERPENT** (`screenshots/run161/boss-serpent.png`). A giant sea serpent, teal on top and
pale underneath, with an orange spiky frill, glowing eyes, a glowing lure on a stalk over its head, and armour shells
down its back with gold hook rings on some of them. Its body loops in and out of the water in big arches. About 8 m of
neck above the water.

Arena: a round lake with five stone platforms and four tall pillars.

- **Phase 1**
  - *Dive and rise:* sinks out of sight; ripples gather under one platform (1.2 s telegraph), and it rises there. Get off
    that platform.
  - *Tail sweep:* its tail sweeps across a row of platforms. Jump it (the tail's frill shows above the water first).
  - *Water spout:* spits a ball of water that bursts into a puddle wave; shield blocks it.
  - *Weak spot:* when it rears up to roar, the gold rings on its back shells face you. **Hookshot a ring** and the
    shell pops off (plates clatter into the water, no gore). With 2 shells off, it slumps onto a platform for 4 s:
    hit its glowing gills (sides of the neck) with the sword.
- **Phase 2**
  - The lake's water level drops a bit; it lights its lure and the room goes dim (still readable; the lure is a soft
    light, `lightBudget`-safe).
  - *Lure trick:* the lure bobs over a platform as if it's safe; then the jaw snaps up from below. Watch the lure's
    shadow, not the light.
  - *Coil squeeze:* loops around a platform; jump to the next before it closes.
  - Same weak spot, more rings.
- **Finish:** number puzzle on the gills ("Which shell is next?": an order or a count).
- **Defeat:** it sinks with a long sigh into a swirl of bubbles and foam, the shells float up as stepping stones. A
  heart container. The Water Jewel rises on a pedestal (jewel + Water Suit). A water spout lifts you up out of the
  pond onto the dock.

### 7.3 Dungeon 3: Forest Temple (Sun Hollow, `cavern`), item: BOW

Feel: a sunken jungle under giant roots. Huge trunks, hanging vines, ferns, moss, sun shafts falling through gaps in
the canopy far above, fireflies and drifting spores. Some halls are roots and stone, some are open jungle floors. The
existing Sun Hollow layout stays (12 rooms: entrance, the big hub with four mouths, wings, the shortcut that opens
later). Only its dressing changes: a new `dungeonStyles` "jungle" style over the same walls. The Lantern still comes
with the jewel and helps in the darker root tunnels.

Layout (today's rooms, re-dressed):

1. **Root Stair Landing.** Down the root stair from Mossy Hollow. No exit until cleared.
2. **Sun Stones** (today `cb1`/`cb2` -> `cp1`/`cp2`): gold stone on gold, fire stone on fire. Opens door `cd0`.
3. **The Four-Mouth Hub** (`CAVERN_SHAPE` room 2, wide). A giant tree trunk in the middle. East first for the key
   (`cs`, `ck`), the compass in the east wing (`ccompass`). The west shortcut (`cdShort`) opens later from the other side.
4. **Vine Climb.** Climbable vine walls up to a ledge (the climb code exists). Heart chest (`cheart`).
5. **Number Pads** (today's pads: step on 2, then 3, then 5). Spore pods puff when you step wrong (just a sneeze sound).
6. **Three Suns** (today's eye room: little sun, bigger, biggest).
7. **Bow room** (today the sling chest `csling` sits here): **BOW**. Target practice: three hanging seed pods to shoot.
8. **Far Eye** (today `csfar`, a ranged switch): shoot the eye high in the canopy with the bow. Opens `cdFar`.
9. **Canopy Walk.** Rope bridges between trees; Thorn Pods spit seeds (block with the shield; it bounces back and pops them).
   Gold chest (50).
10. **Big key** (today `ckb`), behind a door that needs two arrows through two burning torches in a row
    ("count the suns": a number rule on the mural).
11. **Boss door** -> **Thornmantis's glade.**

Item changes: Sun Hollow's chests today give the sling, hookshot and compass. Now: BOW (new), compass (kept), and
the hookshot moves to the Water Temple. The sling moves to Green Forest's chest (`grove` `gc`, which had the bow).
Rule for old saves: you keep everything you already own; a chest whose item you already have pays rupees instead.
`relics.ts` `TEMPLE_ITEM` maps each moved item to its new temple, so overworld secrets (`finds.tsx`, `nooks.tsx`)
can't hand them out early.

Enemies: Grove Lizard (`timesprout`, exists), Thorn Pod (new: a plant that pops up and spits seeds, like a turret;
reflect them with the shield), Vine Creeper (new: a slow vine snake you cut with the sword).

**Boss: THORNMANTIS** (`screenshots/run161/boss-mantis.png`). A giant mantis made of bramble and bark: four long
thorny walking legs, two huge curved scythe arms raised over its head, leaf wings, one big glowing amber eye in the
middle of its face (two smaller ones at the sides), long antennae, and a glowing green-gold seed in a bramble cage on
its back. About 7 m tall with its arms up.

Arena: a round jungle glade ringed by giant trunks, vines hanging down, sun shafts.

- **Phase 1**
  - *Scythe swipe:* draws one arm back (it creaks, 0.8 s), then a wide swipe. Shield blocks it (big push back), or
    duck behind a root.
  - *Double chop:* both arms high, then slams down in front of it. Step back.
  - *Seed spit:* spits three seeds that sprout bramble walls for a few seconds, splitting the arena.
  - *Weak spot:* after a double chop its arms are stuck in the ground for 3 s and its big eye opens wide. **Shoot the
    eye with the bow.** It reels and drops its head low: slash the seed on its back.
- **Phase 2**
  - *Canopy drop:* it leaps up into the canopy and vanishes. Leaves fall in a circle under where it'll land (its
    shadow grows, 1.2 s). Move.
  - *Leaf wind:* beats its leaf wings; a gust pushes you toward bramble walls (gentle push, no hurt).
  - Its eye only opens for a moment after it lands from the canopy: shoot it then.
- **Finish:** number puzzle on the seed ("How many thorns are left?" counting / multiplying in rows).
- **Defeat:** it folds up, its bark turns to dry leaves, and it bursts into a whirl of leaves and petals that float
  away. A heart container. The Sun Jewel rises on a pedestal of roots in a beam of sun (jewel + Lantern). The roots
  lift you up into Mossy Hollow.

### 7.4 More after the three (proposal, for Payton to pick)

The castle comes next, exactly as now (set the three jewels at the altar). After that the later lands already exist
and already go in order (`worldUnlocked`, `SECOND_ARC`, `THIRD_ARC`). The same rules can carry on there, one at a
time: hidden until it's their turn, Garrow and the Waystone point the way, one new item, one big boss each. Ideas
for Payton to choose from (no story details, just the look):

- **4. Night temple** (Night Grave): Item: a lantern-shield trick or the Ice Sword. Boss idea: a huge stone owl with
  lantern eyes.
- **5. Sand temple** (Sand Land): Item: Boomerang (exists, Blue Lake chest today). Boss idea: a giant sand beetle on
  six legs that burrows.
- **6. Sky / ridge temple** (High Ridge): Item: the Glider (exists). Boss idea: a big thunder hawk.

---

## 8. Save and flag plan (old saves keep working)

Everything new goes in `quests` (a `Record<string, number>` that is already saved, loaded and copied in `saves.ts`)
or is worked out from fields saves already have. **No new top-level save fields, no schema change, no migration
write.** Reading old saves never breaks; new keys default to 0.

New `quests` keys:

| Key | Values | Set when |
|---|---|---|
| `shieldGift` | 1 | Ash hands you the wooden shield (also sets `hasShield`) |
| `wayMet` | 1 = met Garrow, 2 = fell, 3 = came back up with the Fire Jewel | the cutscene / fall / ride up |
| `heard_crater` | 1 | Garrow's first talk |
| `heard_marsh` | 1 | Garrow after the Fire Jewel |
| `heard_cavern` | 1 | Garrow after the Water Jewel |
| `rootsOpen` | 1 | the Mossy Hollow roots-open cutscene played (so it plays once) |
| `wayDone` | 1 | Garrow's "three rings" talk |

Derived, never stored:

- `heard(w) = quests["heard_" + w] >= 1 || cleared(w) || cleared(previous jewel temple)`. Old saves that already
  cleared something are treated as having heard of it and of the next one.
- `worldUnlocked` (store.ts) for the jewel temples: `crater`: `wayMet >= 1 || cleared crater`; `marsh`: `cleared
  crater || cleared marsh`; `cavern`: `cleared marsh || cleared cavern`. `keep` unchanged (all three jewels).
  `FIRST_ARC` becomes `["meadow", "crater", "marsh", "cavern", "keep"]`. `crater` stays in `SECOND_ARC` too (it
  already plays both parts today, and it'll be cleared early, so the second arc's order still works).
- `GEM_ORDER` becomes `["ruby", "sapphire", "emerald"]` (UI and ceremony order only; the altar slots don't move).
- Sealed in: `!worldsCleared.includes(world)` (no flag).
- Rings lit on the Waystone: the number of the three jewels you hold.
- Leaving Oakstead: needs `hasSword && hasShield`. **Exempt any save that is already past the opening** (any gem, any
  cleared world other than meadow, `hasHorse`, or a resume spot outside Oakstead), so nobody gets stuck in town.

Old-save cases (each gets a test in `scripts/`):

1. New file: walks the whole new path.
2. Old save, nothing cleared, standing in the field: field stays open; dungeons stay shut until they walk into
   Waystone Hollow and meet Garrow (the scene plays for them too).
3. Old save with Sun Hollow (cavern) cleared first, the old way: they keep the jewel, the Lantern, the items. Fire is
   unlocked once they meet Garrow, water after fire; cavern stays enterable (it's cleared).
4. Old save with the sealed crag already open (`bombRock`) but Fire not done: the crag is gone; Garrow's shaft is the
   way in.
5. Old save holding the bow from Green Forest, or the hookshot / sling from Sun Hollow: kept. The moved chests pay
   rupees instead.
6. Old save resuming inside a temple: resumes there as today; if the rooms got shorter (Fire Temple), clamp to the
   nearest room. Exits go to the new exit spots.
7. Any save where the time skip already happened: untouched; Garrow uses his three-years line.

Unit tests: extend `scripts/relics.test.mjs` style tests with `scripts/order.test.mjs`: unlock order for a fresh save,
every old-save case above, "a chest never grants an owned item", and "no sealed entrance renders".

---

## 9. Phased build plan (small steps, each one deployable)

Every phase: a short QA script in `screenshots/_r16xNAME.mjs`, before/after shots in a sheet, `npm run check`
/ lint / tests, deploy with the existing deploy script, never push. Each phase leaves the game playable and no save
broken. Order matters (later phases assume earlier ones).

1. **Hide sealed entrances.** `DungeonMouths` draws a `GateArch` / `SealedCrag` only when `worldGateOpen` is true; no
   collision and no "Sealed. Not yet." for shut ones. (Small; instantly fixes "they shouldn't all be there".)
2. **New order (logic only).** `worldUnlocked` / `worldGateOpen` / `FIRST_ARC` / `GEM_ORDER`, the `heard()` helper,
   map markers for the next temple only, hint and rumor text for the next temple only (`askHint.ts`, `hint.ts`,
   `companion.ts`, `dialogue.ts` lines about the dark mouth / sealed crag), cheat-list order, `order.test.mjs`. Until
   phase 5 lands, Fire's way in is temporarily the old crater mouth with the crag removed (so the game stays finishable
   at every step).
3. **Sword + shield to leave Oakstead.** An exits survey script lists every way out of town. Ash gives the shield after
   the sword lesson (`shieldGift`). Friendly blockers on every exit; the old-save exemption.
4. **Waystone Hollow + Garrow (static).** New small realm (like `deepwood`: far off the map, its own floor and OoT
   cliff walls, a wall-gap path with a fade in from Oakstead's north road, a far gap out to the field). The Waystone with
   3 rings that light from held jewels, the stone wolves moved from `CaveMouth`, campfire, Garrow on the villager rig,
   his lines via the normal talk (A). Remove `CaveMouth` from the field.
5. **The cutscene and the fall.** `live.cine` walk-in, camera shots, auto-talk, crack decal, falling wedges, the real
   shaft, falling pose, fade, ash landing in `crater` room 0. The open shaft afterwards. Remove the old crater mouth.
   Retire the crag branch in `songs.ts`.
6. **Fire Temple pass.** Lava contact damage + pop back to safe ground; sealed-in rule; shorter room count (with the
   resume clamp); Bomb Bag chest (+ `TEMPLE_ITEM` bombs -> crater, Tess's line); new room puzzles, the fire bridge,
   Ember Bat; first-temple shield-burn safety; gold chests.
7. **Ashmaw.** Model (built from the concept: rock plates over a glowing core, fire mane), animations (prowl, crouch,
   pounce, rear + breath, fall over, crumble), the attack brain on the existing boss state machine (`FieldFoe`
   boss branch: telegraphs, windows, arena bounds), bomb-in-mouth check, the core number puzzle, the poof defeat, the
   pedestal + lift ride up. iPad budget: one merged mesh per material, no real-time lights.
8. **Back up + Water reveal.** Ride-up arrival, Garrow's second talk, `heard_marsh`, the Waystone beam, the pond
   whirlpool (rendered + its trigger), the rumor line, the far gap of the Hollow opens. Remove the old marsh mouth.
9. **Water Temple pass.** Swim-and-climb rooms, floating platforms, the current ring, hookshot moved here, hook rings,
   sluice-gate number puzzle (a simple water-level step per room), Snapjaw and Drift Jelly, gold chests. Pond exit.
10. **Brinecoil.** Model (tapered tube body with arches, frill, lure, shells), dive/rise, tail sweep, spout, shell
    hooking, lure trick, number puzzle, foam defeat, water-spout ride up.
11. **Forest reveal + jungle dressing.** Garrow's third talk, `heard_cavern`, the Mossy Hollow root arch + roots-open
    cutscene, a `jungle` dungeon style for `cavern` (trunks, vines, ferns, sun shafts, fireflies; same walls), the
    bow moved here (sling to Green Forest), Thorn Pod and Vine Creeper.
12. **Thornmantis.** Model (bark limbs, scythes, leaf wings, eye, seed cage), swipe/chop/seed walls, canopy drop, wind,
    eye-arrow check, number puzzle, leaf defeat, roots ride up.
13. **Waystone whole + full QA.** Garrow's last talk (`wayDone`), the pointer to the castle altar, update
    `scripts/qa-playthrough.mjs` to the new order, the old-save matrix, a real-input solve of each temple, iPad
    portrait/landscape HUD check, a sound loudness check on the boss roars.
14. **(Optional, later)** Give each later land's entrance its own look instead of the shared rock crag, revealed on its
    turn.

## 10. Open questions for Payton (all have defaults, so building can start)

1. Should Garrow say he knew your dad? (Default: no. The line is written and marked OPTIONAL.)
2. Before you meet Garrow, should EVERY way out of Oakstead be shut, or only shut without a sword and shield?
   (Default: shut until you have both AND until you've met Garrow; after the Fire Temple the whole field is open.)
3. Boss names OK? Ashmaw, Brinecoil, Thornmantis.
4. Which dungeons next after the castle? (Section 7.4.)
