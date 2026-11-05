# Numera Field hub — plan (Run 177, no code)

Goal (Payton): Numera Field works like a classic 3D-adventure hub field. Lots of edge exits; walking into one
fades to black and loads a real area. Oakstead shrinks to a small village.

Note: another agent has a WIP `src/game/world3d/fieldHub.ts` (ridge openings → fade + load). Build on it; don't fork it.

## 1. Field layout
- One big open field inside the ring ridge (`ridgeData` OPENINGS). Gentle hills, a river/brook, a few landmarks
  (lone tree, standing stones, ruined tower) for finding your way. No more dead-end rockfall pockets.
- 8–10 exits spaced around the edge, each one a short canyon/arch cut with a signpost: village (Oakstead),
  forest (Deepwood), mountain pass (North Pass), lake, desert/waste, castle road, Stone Road (east), ranch, cave.
- Each exit is a narrow cut (≤ 5 m wide) so you can't see what's on the far side.

## 2. Exit → load flow
1. Trigger band 6–8 m into the cut. Hero walks on by himself, input locked (reuse the wallPath walk-through).
2. 0.6 s fade to black; unload the field chunk, load the target area (`beginRealm`); spawn at that area's
   matching entrance, facing in.
3. Fade in, hero walks 3 m forward, control comes back. Save `lastExit` so Continue and returning drop you at the right cut.
4. Coming back the other way does the same thing in reverse, landing at the field side of the same cut.
- Data: one `FIELD_EXITS` table `{ id, angle, cutWidth, target, targetSpawn, sign }` used by the art, the triggers, the minimap and the save.

## 3. Oakstead → small village
- Cut it down to 4–6 houses around a well/square, a shop, a small field patch and a pen. Take out the
  hot-air balloons and balloon chart props/routes entirely (with their saves/quests migrated or retired).
- Keep the NPCs that matter (Gran, quest givers); move the rest into the houses or drop them.
- Village has one exit to the field (plus optional back path to the forest).

## 4. Performance and safety
- Only the current area is in the scene. The field keeps far-LOD silhouettes of the cliffs only.
- Save round-trip: resume inside an area or on the field at the last exit; fall back to a safe field spawn.
- Tests: exit table angles sit inside ridge openings; every target spawn is on walkable ground; no exit overlaps another.

## 5. Order of work
1. FIELD_EXITS table + triggers + fade (reuse wallPath walk-through).  2. Convert existing openings.
3. Shrink Oakstead, remove balloons.  4. Minimap/sign labels.  5. Save/Continue + QA round-trip + stuck probes at every cut.
