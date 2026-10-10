# Numeria master checklist

Status: ok / wip / todo / bug. Verified: how (probe, screenshot, code read) and date. Issues: open problems.

| Area / system | Status | Verified | Issues |
|---|---|---|---|
| Player (hero controller, WorldCanvas.tsx) | ok | qa-motion-probe 7/7 (9 Oct) | P1 audit this run |
| Movement physics (speed, drift, jump, landing) | wip | — | P1 audit: diagonal speed, drift, infinite jump, mid-air hang, roof jump |
| Horse (riding, gaits, reins, dismount) | ok | qa-motion-probe, qa-paddock-bridge (9 Oct) | P1: passing through houses/fences |
| Camera (sight line, collision) | ok | _camcol, motion probe (9 Oct) | — |
| Sun Meadow (overworld) | ok | sweep 48/48 (9 Oct) | — |
| Oakstead (village) | wip | — | P5: purposeless stair in town, doors/foundations |
| Oakstead Field | ok | sweep (9 Oct) | — |
| Castle / moat / drawbridge | ok | qa-paddock-bridge (9 Oct) | — |
| Walls and passages | ok | sweep | — |
| Trees | ok | float probe | — |
| Grass (GrassTerrain segs fixed) | ok | E1 shots | do not raise segs |
| Rocks and cliffs | ok | float probe A1 | — |
| Water and swimming | wip | — | P1: swim on dry land / walk on deep water |
| Chickens | wip | — | P3: behaviour state machine |
| Sheep and animals | wip | — | P4: grazing, flocking |
| NPCs and dialogue | ok | discprobe (9 Oct) | talk ordering for fieldPlay talkOk unaudited |
| Enemies and fangs | ok | _combatprobe 3/3 | — |
| Combat | ok | _combatprobe 3/3 | — |
| Footprints | ok | code read | — |
| Green-water dungeon -> water suit | wip | — | P2: no drowning while worn, visual |
| Fire dungeon -> heat suit | wip | — | P2: heat damage before/none after, visual |
| Dark dungeon -> lantern | wip | — | P2: real light, not a screen circle |
| Items and inventory | ok | _touchprobe 12/12 | — |
| Audio (music, sfx, ambient) | ok | renders by level only | not listened |
| UI and iPad | ok | _touchprobe 12/12 | no real device |
