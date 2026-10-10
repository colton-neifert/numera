# Numeria master checklist

Status: ok / wip / todo / bug. Verified: how (probe, screenshot, code read) and date. Issues: open problems.

| Area / system | Status | Verified | Issues |
|---|---|---|---|
| Player (hero controller, WorldCanvas.tsx) | ok | qa-motion-probe 7/7 (9 Oct) | P1 audit this run |
| Movement physics (speed, drift, jump, landing) | ok | screenshots/_p1probe.mjs 10/10 (10 Oct) | fixed: Z-target strafe+forward summed (diag faster); jump tap eaten by a hitch-frame crouch. Probe speeds are wall-clock ratios at ~3 fps |
| Hero face and hair | ok | CharLab face6-* (front/side/3-4/back) (10 Oct) | faceted 3D nose, mouth groove + lower-lip ridge, cheeks, chin and jaw corners sculpted into the skull; side-part hair locks bent along the scalp. Mouth line is still ink inside the groove (subtle at a distance) |
| Horse (riding, gaits, reins, dismount) | ok | _p1probe horse; _horseshot reinOk=true (10 Oct) | stirrups added (leather + iron under each boot); house fix from earlier. Screenshots cluttered by town props (signpost in left view) |
| Camera (sight line, collision) | ok | _camcol, motion probe (9 Oct) | — |
| Sun Meadow (overworld) | ok | sweep 48/48 (9 Oct) | — |
| Oakstead (village) | ok | _housecheck (10 Oct) | no purposeless stairs. House pads now settled flat at their centre height (field.ts settleHousePads): 17 of 24 buildings 0 m off at all corners and doors (was 6 m+ / 0.5 m off). Left: shop/smith/manor one corner 0.16-0.34 m where pads touch, eatery hillside back corner 6.7 m (built into the slope), keep/jail/shrine are castle-side stone bases |
| Oakstead Field | ok | sweep (9 Oct) | — |
| Castle / moat / drawbridge | ok | qa-paddock-bridge (9 Oct) | — |
| Walls and passages | ok | sweep | — |
| Trees | ok | float probe | — |
| Grass (GrassTerrain segs fixed) | ok | E1 shots | do not raise segs |
| Rocks and cliffs | ok | float probe A1 | — |
| Water and swimming | ok | _p1probe grid 0 dry swim cells, pond centre swims (10 Oct) | no drowning system exists |
| Chickens | ok | hen-brain.test 4/4, _henprobe 2/2, screenshots/hen-flee.png (10 Oct) | rage swarm kept as before; feathers small at distance |
| Sheep and animals | ok | sheep-brain.test 2/2; screenshots/sheep-graze.png; in-game calm 5/8 moved (10 Oct) | in-game sprint-shy not shown (hero blocked at the pen, test covers it); secrets SheepFlock/SheepRun/townSheep left on their own code |
| NPCs and dialogue | ok | discprobe (9 Oct) | talk ordering for fieldPlay talkOk unaudited |
| Enemies and fangs | ok | _combatprobe 3/3; _fangcheck 6/6 (grayfang+plusling, idle/yell/chase) (10 Oct) | wolf fangs: root inside the snout, tip below it, pointing down. Lizard teeth are part of the jaw mesh. No change needed |
| Combat | ok | _combatprobe 3/3 | — |
| Footprints | ok | code read | — |
| Green-water dungeon -> water suit | ok | relics.test 3/3, _relicprobe (10 Oct) | added: Water Suit granted once with the sapphire (marsh gate, now at -92,-160 inside the ridge), blue-green outfit, removes the new breath meter (20 s, deep meadow swimming only, 1 heart per 2.5 s when empty, never the last heart). Retake in open ground: screenshots/watersuit-sheet.png |
| Fire dungeon -> heat suit | ok | _relicprobe heat 3/3 (10 Oct), screenshots/relic-heat.png | added: heat zones = crater/hollow lava pools + 1.8 m; shimmer wisps, warning hint, 1 heart per 2.2 s, never the last heart; Heat Suit (red) removes it |
| Dark dungeon -> lantern | ok | _relicprobe lantern (10 Oct), relic-lantern.png vs relic-nolantern.png | added: Lantern from the cavern gate, hangs on the left hip; in cavern + dark temples the one personal dungeon light turns into a warm 16 m lantern light at the hip. No screen overlay |
| Items and inventory | ok | _touchprobe 12/12; _relicprobe save/continue (10 Oct) | Water/Heat Suit (use = wear/take off) and Lantern in the pack with new icons; old saves holding a jewel get its relic on load |
| Audio (music, sfx, ambient) | ok | renders by level only | not listened |
| UI and iPad | ok | _touchprobe 12/12 | no real device |

| Temple gates reachable | ok | _templereach 10/10 (10 Oct), screenshots/gates/*.png | marsh mouth moved (252,-462) -> (-92,-160), south bank of the village pond; sealed crag (640,-260) -> (172,-104), east foothills off the Stone Road. Both were outside the ridge with no way in. Stepping-stone trail from the nearest path. Map/quests/ReturnGates/songs/crag collider all read TEMPLE_GATES. Walked from spawn: marsh enters; crag blocks until bombRock, then enters |

## Next up
1. Smooth the last pad seams (shop/smith/manor corners 0.2-0.3 m) and look at the eatery's hillside back corner.
2. Lantern/heat/water hero screenshots inside the moved temples on a real walk-in (not a warp).
3. Gate camera close-ups: setShot was ignored in the reach probe, the shots use the follow cam.
4. The marsh gate sits by a tree on its west side; consider moving the tree a few metres if it hides the arch.
