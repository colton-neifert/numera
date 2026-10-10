# Numeria master checklist

Status: ok / wip / todo / bug. Verified: how (probe, screenshot, code read) and date. Issues: open problems.

| Area / system | Status | Verified | Issues |
|---|---|---|---|
| Player (hero controller, WorldCanvas.tsx) | ok | qa-motion-probe 7/7 (9 Oct) | P1 audit this run |
| Movement physics (speed, drift, jump, landing) | ok | screenshots/_p1probe.mjs 10/10 (10 Oct) | fixed: Z-target strafe+forward summed (diag faster); jump tap eaten by a hitch-frame crouch. Probe speeds are wall-clock ratios at ~3 fps |
| Horse (riding, gaits, reins, dismount) | ok | _p1probe horse (10 Oct) | fixed: nose/rump sank 0.63 m into houses (rider-point collision); fence case covered by same code path, not probed separately |
| Camera (sight line, collision) | ok | _camcol, motion probe (9 Oct) | — |
| Sun Meadow (overworld) | ok | sweep 48/48 (9 Oct) | — |
| Oakstead (village) | wip | — | P5: purposeless stair in town, doors/foundations |
| Oakstead Field | ok | sweep (9 Oct) | — |
| Castle / moat / drawbridge | ok | qa-paddock-bridge (9 Oct) | — |
| Walls and passages | ok | sweep | — |
| Trees | ok | float probe | — |
| Grass (GrassTerrain segs fixed) | ok | E1 shots | do not raise segs |
| Rocks and cliffs | ok | float probe A1 | — |
| Water and swimming | ok | _p1probe grid 0 dry swim cells, pond centre swims (10 Oct) | no drowning system exists |
| Chickens | ok | hen-brain.test 4/4, _henprobe 2/2, screenshots/hen-flee.png (10 Oct) | rage swarm kept as before; feathers small at distance |
| Sheep and animals | wip | — | P4: grazing, flocking |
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
