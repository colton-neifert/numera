# Brief 18 (visual overhaul; the older docs/brief18.md is the minigames brief) — NUMERIA: Massive original N64-style visual overhaul (summary)

Received 2026-10-27 16:50 CDT (via the parent agent). Order: the current OoT priority first (canyon rock cliffs,
bombable cracked walls, OoT-layout HUD), then this list in order.

1. Cohesive N64 style: visible low-poly, chunky readable silhouettes, crisp simple textures, restrained colour
   variation; no PBR shine, no blur.
2. Trees and forests: real trunks, branches, roots; tiered canopies; bark; variety; placement with paths and
   clearings; ground transitions. Nicer and fewer bushes; flowers.
3. Distinct ground materials: bright / forest / shaded / near-water grass, dirt paths, soil, rocky, mossy, dry ground.
4. MOST IMPORTANT: huge natural outer world-boundary cliffs and ridges with distant mountains. No boxes, fences or
   exposed edges. Audit every direction for out-of-bounds and see-through spots; collision matches visuals.
5. Houses: varied roofs, supports, foundations, doors, porches, chimneys, props, at the right scale.
6. Castle silhouette with towers and battlements, framed by terrain, set into the cliff.
7. Grottos, holes and cave entrances connect to the terrain, with a dark transition, set into cliffs.
8. Water edges, bridges, stepping stones, fences, ladders, signs, chests.
9. Hero: OoT-like proportions but original; check from the gameplay camera.
10. Sword and shield: correct hand placement, stowed shield on the back, smooth draw/stow (as the shield batch).
11. Lighting, sky and distant scenery: consistent.
12. Scale, grounding and collision audit: no floating objects, no escapes.
13. Don't break movement, camera, inventory, saves or math.
14. Autonomous loop: inspect, implement, run, check from the player camera, fix, repeat; report honestly what was
    and wasn't tested.

Rules: original assets only (OoT is reference only), iPad-playable. Deploy batches with scripts/deploy-hp.sh, never
push, before/after shots in screenshots/run158 with no spoilers.
