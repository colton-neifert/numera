# Numeria master checklist

Status: ok / wip / todo / bug. Verified: how (probe, screenshot, code read) and date. Issues: open problems.

| Area / system | Status | Verified | Issues |
|---|---|---|---|
| Player (hero controller, WorldCanvas.tsx) | ok | qa-motion-probe 7/7 (9 Oct) | P1 audit this run |
| Movement physics (speed, drift, jump, landing) | ok | screenshots/_p1probe.mjs 10/10 (10 Oct) | fixed: Z-target strafe+forward summed (diag faster); jump tap eaten by a hitch-frame crouch. Probe speeds are wall-clock ratios at ~3 fps |
| Horse (riding, gaits, reins, dismount) | ok | _p1probe horse (10 Oct) | fixed: nose/rump sank 0.63 m into houses (rider-point collision); fence case covered by same code path, not probed separately |
| Camera (sight line, collision) | ok | _camcol, motion probe (9 Oct) | — |
| Sun Meadow (overworld) | ok | sweep 48/48 (9 Oct) | — |
| Oakstead (village) | ok | town-top/town-n screenshots + code read (10 Oct) | no stair without a purpose found: terrace Steps (terraces.tsx) join real MID/TOP terrace levels, OLD house outside stair leads to a walkable loft (houseLift 1.7 m, meshes present), OakStairs is the exit to the field. No change made. Doors/foundations looked fine from above, no close-up check |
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
| Enemies and fangs | ok | _combatprobe 3/3 | — |
| Combat | ok | _combatprobe 3/3 | — |
| Footprints | ok | code read | — |
| Green-water dungeon -> water suit | n/a | code read 10 Oct | DOES NOT EXIST: marsh gives the sapphire gem; no suit item, no drowning. Needs design decision |
| Fire dungeon -> heat suit | n/a | code read 10 Oct | DOES NOT EXIST: crater gives the ruby; no heat damage system |
| Dark dungeon -> lantern | n/a | code read 10 Oct | DOES NOT EXIST: no lantern item; dark worlds use a cold hemi fill (no screen circle either) |
| Items and inventory | ok | _touchprobe 12/12 | — |
| Audio (music, sfx, ambient) | ok | renders by level only | not listened |
| UI and iPad | ok | _touchprobe 12/12 | no real device |

## Next up
1. Decide whether to add the water suit / heat suit / lantern (they do not exist; marsh, crater and the dark temples give gems). Adding them needs a save field, a grant at the dungeon end, a drowning or heat system and hero visuals.
2. Paddock/yard fence ride-through probe (same code path as the house fix, not probed on its own).
3. A crouch decided by frame dt (crouchHold) on slow frames: the tap is fixed, but a long hitch can still start a crouch.
4. fieldPlay talkOk consumeTalk ordering (carried over from 135).
5. Close-up door/foundation sweep of every Oakstead house.
