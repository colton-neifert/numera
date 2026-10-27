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
