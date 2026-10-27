# Brief 19 — NUMERIA: Emergency visual quality overhaul (summary)

Received 2026-10-27 16:51 CDT (via the parent agent). OVERRIDES the low-poly requirement of brief 18
(docs/brief18-visual-overhaul.md) and older briefs: Numeria does NOT have to be low-poly.

Goal: Zelda-level charm and quality. Use smooth or curved geometry, custom meshes, subdivision, bevels, better
textures and materials wherever they help. Each object should look like what it is (not "everything round").

Key rules
- No ball-on-stick trees: tapered trunks, real branches, layered irregular foliage, several species.
- Irregular leafy bushes.
- Mountains and hills as connected landforms with ridges and ledges, not cones or lumps.
- Irregular rock and cliff meshes with crevices.
- Clouds with irregular silhouettes.
- Real roof architecture.
- Ground as a coherent textured surface.
- Characters with modelled anatomy and clothing, not stacked primitives; hair with a deliberate silhouette.
- A well-designed sword and shield.
- Materials: bark, leaves, grass, dirt, stone, wood, cloth, leather, metal, water, castle walls; sensible roughness
  and colour variation; no plastic shine.
- Buildings and castle: coherent architecture, strong silhouette.
- Lighting: cohesive, distinct moods for forest, meadow and caves.
- Never add more spheres as a fix.
- Efficient on iPad (instancing, LOD). Don't break gameplay, saves or math.

Order
1. Finish the current OoT priority: rock cliffs, bombable walls, OoT-layout HUD.
2. Biggest offenders: trees, bushes, terrain + boundary cliffs + mountains, rocks, clouds, roofs and buildings, castle.
3. Hero and gear, the shield batch, NPCs.

Process: inspect from the gameplay camera, fix, repeat; report honestly what was tested. Before/after shots
(screenshots/run158), deploy with scripts/deploy-hp.sh, never push.
