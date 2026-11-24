# Numeria Island Plan

**Status:** planning only (23 Nov 2026). No game code in this pass. This document supersedes `docs/field-hub-plan.md` for *outdoor* travel: Payton no longer wants fade-to-black when walking from one outdoor place to another. Doorways into houses, caves, temples, and the Far Tower interior may still fade.

**Branch:** `visual-overhaul`. **Repo:** `/workspace/numera`. **Must run on iPad.** **Never push.** Do not deploy hero-mesh changes (including a belt worn on the hero) without Payton's yes and pictures first. Do not change the Far Tower's look — Payton loves it.

Standing rules for every later build pass: original assets only; no Nintendo names in the game; bloodless; faith-friendly (no saint or halo imagery; Skybelt wings are metal robotic wings, not angel wings); never show "Veyr"; no ball or boxy primitives for characters; keep saves and math working; be honest about what was tested.

A *work block* here is one day or night session (the 9 AM CT or 8 PM CT block), roughly a few hours of focused work.

---

## For Payton (short version)

Numeria becomes one huge island you can walk all the way around. The edge is sand and little calm white waves, not big crashing ones. The land has grass, pine forests, tall-grass fields, dry rocky places, a lake, and real tall cliffs, deep canyons, and mountains with lookout spots. You will not fade to black when you walk from the town to the woods to the lake — it is all one world. You can open a map of the whole island and see where you are. Cool stone Oak Platforms with the Oakstead tree-and-leaves mark let you play a song on your flute, slowly disappear, then float down from the sky at the place you picked. A hard early quest gives you the Skybelt, a thick robotic armor piece covering just the stomach (not a thin belt, not a full-body suit): jump, then jump again in the air, the belt opens, metal wings snap out, and you glide and steer. You can also climb cliff walls. Later, ringing a giant bell wakes Sapphire, and you can fly her anywhere. Houses, caves, and temples still use doors.

Honest time: a first walkable island with a beach and some biomes can show in about 3–4 days. The quiet new item popups can show even sooner. The whole island, climbing, Skybelt, map, platforms, and dragon flight will take about 4–6 weeks of day and night work, done in stages.

---

## 1. Current architecture

### 1.1 Worlds, realms, and the overworld

Two different “place” systems live side by side.

- **`WorldId`** (`src/game/types.ts`, `WORLD_META` in `src/game/content.ts`) is the story/dungeon id. The 3D overworld is almost always `meadow`. Temples use ids such as `grove`, `cavern`, `lake`, `marsh`, `crater`, `grave`, `ridge`, `spire`. Retired story worlds (`waste`, `keep`, `fen`, `hollow`, `vault`, `echo`) stay in the type union so old saves do not crash. The Far Tower inside is `tower` (not a temple, not in `WORLD_ORDER`).
- **`live.realm`** (`src/game/world3d/live.ts`, `realms.ts`) is the 3D space you are in. `"surface"` is the overworld heightfield. Other realms are loaded pockets: `deepwood`, `waystone`, `sled`, `market`, `oldroot`, `grotto`, `jail`, and a few dungeon rooms. Some pockets sit at far coordinates (Oldroot Cave is at `CAVE_AT` ≈ 2400, 2400) so they do not collide with the Field.

Saves store `place: { world, x, z, house, v? }` and `lastExit` (the last Field ridge cut, used as a Continue fallback). Resume logic is in `src/game/saves.ts` and `src/game/saveRules.ts` (`placeIsSafe`). Temple order already migrates through `migrateTemplePlan8` in `src/game/templePlan.ts`.

### 1.2 How fades work today

Outdoor “walk into a cut, screen goes black, you appear somewhere else” is exactly what Payton wants gone.

| System | Where | What it does |
|---|---|---|
| `watchFieldHub` + `HUB_EXITS` (`fieldHub.ts`) | Heartland ridge openings | Walk into a cut → `beginRealm` → fade via `live.realmWarp` / `live.sleepFade` (~0.45 s, or ~1.1 s if it auto-walks). This is the main outdoor fade. |
| `beginRealm` (`realms.ts`) | Any realm change | Sets `live.realmWarp` `{ phase: "out" \| "hold" \| "in" }`. `WorldCanvas` drives the black fade and teleports `live.x/z`. |
| `live.wallPath` (`wallPath.ts`) | Some canyon / cliff gates | Hero is walked through a cut; fade out, black, fade in. |
| `live.gateCross` | Older gate jumps | Same idea: fade and teleport a short distance. **Oakstead Field signs were already changed** (Run 158) to be plain walk-through gaps with only a place-name banner — that is the model for the island. |
| Temple / secret / arc mouths (`village.tsx`, `WorldCanvas`) | Field arches and cave mouths | Walk in → fade → `enterWorld` / dungeon load. **Keep this** for interiors. |
| Houses (`house.tsx`, `live.doorUse`) | Oakstead doors, inn, tree house | Door push, often a fade, interior scene. **Keep this.** |
| `Homeward Hymn` (`songs.ts`) | Ocarina song | After a short delay, instant snap home to `(0, 12)` and `enterWorld("meadow")`. Should later use the same travel cutscene as Oak Platforms. |
| Death / sleep | `live.sleepFade` | Fade to black, wake at a spawn. Unrelated to area travel. |

Many hub exits already land on the **same** surface heightfield (Mountain Pass, Veil Pool, Hush Wood, Hidden Hamlet, Far Pond, Buried Dunes, Castle Road). The fade exists because the ridge is a solid wall. Opening those cuts into real valleys means you can just walk through — no load, no fade.

Realms that are truly separate spaces (Deepwood glades, Waystone Hollow, Sled Hill, the Market, Oldroot Cave, grottos) either move onto the island as real outdoor (or door-entered) places, or stay interiors entered by a door or cave mouth.

### 1.3 Existing outdoor places (and where they sit on one island)

The heartland is an ellipse around `RIDGE_C = (0, -8)`, about **496 m east–west** and **376 m north–south**, wall thickness 11 m, crest only **~18 m** high. **+Z is north.** Oakstead sits south of center at about `(0, -108)`. The castle is north of town at `KEEP_Z = 96`. The **Far Tower** stands in the middle of the Field at **`(-40, -24)`** — do not move it, and do not change its mesh.

Temple mouths today (from `TEMPLE_GATES`, `SECRET_MOUTHS`, `ARC_MOUTHS`, and `TEMPLE_WHERE`):

| Place | Id | About where now |
|---|---|---|
| Green Forest mouth | `grove` | West Field, quiet crack `(-160, -70)` |
| Sun Hollow / Mossy Hollow | `cavern` | Past the hero's tree, south hollow (hub “south”) |
| Blue Lake arch | `lake` | West of Oakstead `(-116, -118)` |
| Reed Crypt (pond swirl) | `marsh` | Village pond `(-84, -176)` / `POND` |
| Cinder Pit / Waystone | `crater` | Castle-road gap / Waystone Hollow (hub “ne”) |
| Night Grave arch | `grave` | North Field, west of the castle `(-80, 98)` |
| High Ridge shelf | `ridge` | East Field `(190, -30)` |
| Clock Tower arch | `spire` | North Field, east of the castle `(70, 104)` |
| Far Pond | surface hub | North, `FAR_POND (-248, 310)` |
| Buried Dunes | surface hub | Southeast, `DESERT_AT (258, -120)` |
| Hush Wood / Hidden Hamlet / Veil Pool | surface hub | West, past the ring |
| Market, Sled Hill, Oldroot Cave | separate realms | Southeast / east / northwest cuts |

The baked heightfield is huge on paper (`HF_SIZE = 52000` m, only **220 segments**, so **~236 m cells**). Almost all *authored* life is inside or just outside the ~500 m heartland. Far landmarks exist as analytic hills, but the ridge and the hub fades keep you from treating them as one walkable country. That is why the island must be *designed*, not just “turn off the wall.”

### 1.4 Rough top-down island layout

Proposed island size: about **3 km east–west** and **2.5 km north–south** (see §2.1). The current Field stays in the **center** so Oakstead, the castle, and the Far Tower keep their coordinates and the Far Tower stays the middle landmark. Biomes and big cliffs spread *outward*. The old ridge becomes **open passes and hills**, not a loading wall.

```
                         N  (calm sea, little white waves)
        .----------------------------------------------------.
       /     PINE HIGHLANDS          ROCKY PEAKS              \
      /      snowy shelves,          tall mountains,           \
     |       lookout cliffs          High Ridge temple,         |
     |                               Clock Tower on a spur      |
     |  PINE FORESTS                                          |
     |  Deepwood, Hush Wood,           DRY / BADLANDS          |
     |  Veil Pool                    Buried Dunes, sandy arch  |
     |                                                         |
     |              HEARTLAND / NUMERIA FIELD                  |
     |              * Far Tower (unchanged, center)            |
     |              Oakstead (south of center)                 |
     |              Castle (north of town)                     |
     |              Woods lake / Blue Lake mouth (southwest)   |
     |              Reed Crypt pond (south of town)            |
     |                                                         |
     |  TALL-GRASS PLAINS              MEADOWS / EAST FIELDS   |
     |  long grass, wind hills         Stone Road, sled slope  |
      \                                                      /
       \   WEST BEACH + SAND              EAST BEACH + SAND /
        '---------------- calm white waves ----------------'
                         S  (calm sea)
```

A **grand canyon** can cut from the northern peaks toward the west or east coast, with a river on its floor and lookout shelves on the rims. **Tall plateaus** sit in the highlands and the dry land, with path-and-climb routes up and glide lines down. Sapphire’s sleep cave stays a place you find in the wild; the **giant bell** sits on a cliff *above* her (already decided).

### 1.5 What we already have to build on

- **Terrain:** Analytic `terrainY` plus a coarse bake, then local sculpting (`mounds`, pond basins, pads) in `field.ts`. `heightAt` is the single ground query for walking, camera, and drawing.
- **Chunked mesh:** `lush/terrain.tsx` already streams LOD rings — near **48 m** chunks at **1.5 m** cells, far **192 m** at 6 m, a vast ring at 24 m (vast is **off on the iPad path**). Chunks build over a few milliseconds per frame and cache geometries.
- **Grass:** Instanced, camera-centered tiles with shader distance fade (`lush/grass.tsx`). The frame governor lowers `atmo.grass`. Low (iPad) tier is a short band (~26 m).
- **Trees:** Instanced per variant in `LushForest` (`lush/trees.tsx`), including pines. No true far impostors yet.
- **Water:** Pond/river shaders already have **shore foam**, shallow color, and small ripples (`lush/water.tsx`). There is **no island-scale ocean** or coastal wave ring yet.
- **Fog / culling:** Day fog starts near 140 / far 760, then haze pulls far to ~400 m so distant cliffs read. Forest fog clamps to ~40 m (or ~220 m from a high lookout). `FogCull` hides meshes past fog (iPad used to draw ~2000 calls, many already fogged out). Landmarks can be exempt (`noCull`) so the Far Tower stays visible.
- **Quality:** Touch devices are forced to `gfxLevel() === "low"` (`lush/atmo.ts`). Low tier: no shadows, lower resolution, leaner grass, FogCull speck ladder (`LOW_STEPS` in `lush/post.tsx`). Governor aims not to sit under ~28 fps.
- **Camera:** Follow cam, `camWall` / `camPitchCap`, `far: 2600` on the overworld canvas. Already handles ledges somewhat; tall cliffs will need more care.
- **Climb today:** Only **placed ladders and vines** (`climb.ts`, `walls.tsx`, Climbing Stones). Not general cliff-surface climbing.
- **Glide today:** `hasGlider` is granted at the **end** (Onyx’s leaf glider). Mid-air hold-jump can glide if that flag is on. This is **not** the Skybelt Payton described.
- **Map today:** A small corner **minimap** of the heartland only (`Minimap.tsx`, about 560 × 480 m). A menu **ValeMap** marks you, roads, and the next temple. Neither is a full-island map.
- **Songs:** Six ocarina songs in `songs.ts`. **Homeward Hymn** already “takes you home,” but as an instant snap. Teachers and the note UI already exist.
- **Oakstead mark:** `OakMark` in `oakMark.tsx` is a short trunk and three leaves, already used on the shield, the square, and the castle. Platforms should use that motif, rebuilt as sculpted geometry (the current mark still uses box/sphere primitives).
- **HUD today:** Hearts and a magic bar top-left, place name, a “Find Pip” chip, item cluster (B/A/C) top-right, **always-on coin counter** bottom-left (`Rupees` already does `n/max` with a small bump), optional compass, minimap bottom-right, plus touch controls. Payton wants the always-on counters gone, replaced by stylish collect popups.

---

## 2. Technical approach: one seamless world on iPad

### 2.1 How big is “gigantical”?

A well-known open-air adventure map is on the order of 10 km. That is too large for this engine on an iPad if every metre is unique, authored, and fully detailed.

**Recommendation:** an island about **3 km across** (roughly 2.5–3.5 km). At a run (~11.5 m/s) a full crossing is a few minutes; on the horse (~20 m/s) less; on Sapphire, a scenic flight. That will feel huge next to today’s ~500 m Field, while still leaving budget for cliffs, towns, and trees.

The island is a **height mask**: land inside a wavy coastline, shallow shelf, then sea. `clampPlayable` today is a giant circle on the coarse grid; it should become “stay on the island / swim in the shallows,” not an invisible wall in the sky.

Ship the new world behind a **feature flag** (for example `?island=1` / a `quests.islandPlan` or `features.ts` switch) until Phase 2–3 are stable, so the current Field remains playable.

### 2.2 Terrain: chunked heightmap, sculpting, and streaming

Keep the `heightAt` contract: one function, used by movement, camera, horse, water, and meshes.

1. **Island macro shape** — a coastline function + biome regions + large features (mountain spines, canyon spline, plateaus, beach shelves) authored as brushes / splines, not 200 hand-placed hills.
2. **Finer collision than the 236 m bake** — steep cliffs and canyon walls cannot live in that coarse grid. Near-player ground should sample the same 1.5 m (or better) field the near terrain chunks already use (`lush/grid.ts`). Bake or cache tiles; stream them with the mesh chunks.
3. **Sculpted cliff faces** — where a heightfield would stair-step, draw real rock walls (the existing `rockWall.ts` / ridge tools) that match `heightAt`. Tag climbable ranges (see §5).
4. **Streaming** — extend `LushTerrain`: iPad keeps a tight near ring plus a coarse far ring, and re-enables a **very cheap vast silhouette ring** (or a baked hoop of far peaks) so vistas do not end in a void. Cap the geometry cache (already trims toward 240–320 entries). Build a few milliseconds per frame, nearest first, as today.
5. **Revision key** — `TERRAIN_REV` already invalidates chunks; island brushes must bump it.

The Far Tower, Oakstead pads, castle hill, and the woods lake basin stay exactly where they are; new land is added *around* them.

### 2.3 Trees, grass, fog, and vistas

- **Trees:** Keep instanced near forests (oaks, pines, birch, bushes). Past ~80–120 m, switch to **impostors** (a few billboard or very low meshes per variant), culled with the fog. Landmark trees stay exempt.
- **Grass:** Instanced clumps, distance fade in the shader (already). iPad: short radius, `atmo.grass` under the governor. Tall-grass biomes use a second, slightly taller tier only near the player — not a wall of blades to the horizon.
- **Fog / draw distance:** Keep the cool day haze so far ridges go blue-grey. For grand views from lookouts, relax fog the way Pip’s lookout already does (`live.y - heightAt` high → farther fog). Never hide the Far Tower. Camera `far` can stay ~2600, but most meshes should already be culled or impostored before that.
- **Ocean:** A large water disc or ring around the island, shader with **small calm incoming waves** and **white foam on the sand** (extend the pond shore foam; do not build Florida surf). Gentle enough to read on a low-res iPad.

### 2.4 Collision, camera, horse, and dragon flight

- **Collision / navigation:** Walk, swim, horse, and NPC probes keep calling `heightAt` plus existing solid lists (trees, houses, rocks). Canyon floors and plateau tops must be walkable; cliff faces either block or are climbable. No invisible walls at old ridge cuts once those cuts are real passes.
- **Camera:** `camWall` must treat 40–80 m cliff faces as walls (stay on the player’s side, no snap to the clifftop). Lookouts may use a slightly longer follow distance. Teleport sky-drop and Sapphire flight need their own camera modes (locked or cinematic, then ease back).
- **Horse:** Bramble can ride any streamed surface chunk. She cannot walk up climb-only walls. If you teleport or fly away, she stays where she was (save `horse: { x, z }` already exists) or can be called with Bramble’s Call when you are on the surface.
- **Sapphire:** Flight is Phase 5. She must cross chunk boundaries without hitching: keep a slightly larger terrain stream radius while airborne, pre-warm chunks along the heading, and never drop the player through an unloaded hole. Landing snaps to `heightAt` when close to ground. iPad: one stick to steer, a simple climb/dive, a land prompt — no extra clutter (see §5.4 and §7).

### 2.5 Perf budget and how to measure it

**iPad target:** a steady **~30 fps** (governor already treats <28 as “slow”). Desktop/high can aim for 40–60.

Rough budget (starting point, to be measured and tightened in Phase 7):

| Budget | iPad (low) | Notes |
|---|---|---|
| Draw calls | ~600–1000 in open Field, spikes under 1400 | Today’s main route has been measured at 1400–2900, which already feels slow. Impostors + FogCull + fewer unique materials are the levers. |
| Triangles | Prefer instancing and merged statics (`StaticMerge`) | No extra realtime lights on low. Shadows stay off on low. |
| Memory | Cap streamed terrain geos (existing 240–320 trim); limit tree/grass instance buffers | Watch texture atlases; original small vertex-color meshes stay cheaper than big maps. |
| Grass | Short band, governor can drop `atmo.grass` to 0 | Already wired. |
| DPR | Start at 1; `LOW_STEPS` may drop to 0.8 | Already wired. |

**How to measure (already partly in the game):**

- `window.__gov.get()` — governor level, grass share.
- `window.__fogCull` — hidden-by-distance counts.
- `window.__gfx` — high/low tier.
- `renderer.info` (add a small dev overlay if missing): `render.calls`, `render.triangles`, `memory.geometries`, `memory.textures`.
- Timed walks: Oakstead square, a forest pocket, a clifftop vista, a beach, Sapphire flight, teleport arrival. Record fps, worst frame, calls, and triangles. Automation should not lock the governor at the bottom (`LOW_STEPS` already special-cases `navigator.webdriver`).

---

## 3. Interiors: what stays a door, what must be seamless

**Must become seamless (no fade, no unload):** every *outdoor-to-outdoor* trip — Field ↔ Oakstead, woods, lake shore, dunes, mountain pass, hush wood, hamlet, castle road, beaches, highlands. Ridge cuts become real land. Oakstead Field’s walk-through gates are the pattern.

**Should stay separate scenes, entered by a door, cave mouth, or hatch (a short fade is fine):**

- All **temple / dungeon interiors** (Green Forest, Sun Hollow, Blue Lake, Reed Crypt, Cinder Pit, Night Grave, High Ridge, Clock Tower, and any leftover stub).
- **Houses**, the inn, shops, the tree house, jail interiors.
- **Caves and grottos** that are truly inside the rock (Oldroot, secret caves, Sapphire’s sleep cave until she is woken and comes outside).
- **The Far Tower interior** (`tower`) and the high door — entered as today; **do not change the tower’s outside look.**

A cave mouth or temple arch is a place on the island you can walk up to and *see*. Stepping through still loads the inside. Coming out returns you to the same mouth, no surprise snap across the map.

---

## 4. Dramatic verticality

Payton wants it to *look* big and also *be* tall: cliffs, grand canyons, mountains, plateaus, and lookouts with grand views.

**Scale (starting point, around the Field, not on top of the Far Tower):**

- Heartland around Oakstead stays gently rolling (today’s hills, tower, and castle still read as the home landmarks).
- Coastal cliffs and canyon walls: about **40–80 m**.
- Highland peaks and plateaus: about **120–200 m** above the sea, **farther from the Field** so they do not dwarf the Far Tower when you stand in town.
- Lookout shelves on rims and peaks, with a clear view back to the tower, the town, the lake, and the sea.

**Terrain:** author a mountain spine, a canyon spline (river on the floor, stepped shelves), and a few plateau brushes. Mix walkable ramps and switchbacks with climb-only faces so there is always a “hard way” and a “kind way.” Waterfalls can hang from canyon lips (the woods lake already has a fall that stops when the lake drains — keep that local puzzle).

**Vistas on iPad:** cheap far terrain or a baked mountain hoop, impostor trees, stronger haze, and landmark exemptions (Far Tower, castle, maybe a peak shrine). Test from at least three lookouts on device (or honest traces if only the box is available).

**Traversal:** climbing up, Skybelt glide down, paths for the horse where it makes sense, grappling hook later where the story already grants it, Sapphire for long hops once she is awake. Falling should land on ledges or water when we can, not in an inescapable pit.

---

## 5. Climbing and the Skybelt (Payton chose both)

### 5.1 Cliff climbing

General **surface climbing**, not only placed ladders. Ladders, vines, and the Climbing Stones stay for special spots.

- **Detection:** a wall is climbable when the ground (or a cliff mesh) is steeper than a threshold (~50–60°) and tagged climbable (rock, not sand, not a house wall, not the Far Tower unless we later add an intended route — default: **do not make the Far Tower a free-climb playground**; keep its existing high-door / hook path).
- **Move:** walk into the wall and press toward it (or jump into it) to grab; stick up/down/sideways to climb; jump to let go. On iPad, the left stick is enough — no extra always-on climb button. A short “Climb” prompt can appear when a grab is possible.
- **Kid-friendly limits:** a generous **climb breath meter** (not a punishing stamina race). It refills quickly on ledges and at the top. When it runs out, the hero slips to the **nearest ledge**, not into a void. Lots of ledges, so long walls are a series of easy rests.
- **Fail-safe:** if you let go high up without the Skybelt open, a short tumble with a small heart cost only after a clearly long fall (today’s fall rules, tuned). Water and grass shelves below big climbs.

Estimate lives in Phase 4.

### 5.2 The Skybelt (flying suit)

This is **not** a cloth cape and **not** named after any film weapon. In the game it is the **Skybelt**: a cool, thick, robotic / cybernetic belt. While it is on:

1. Jump.
2. Jump again in the air.
3. The hero rotates onto their stomach.
4. The belt’s sides open; **shiny silver metal robotic wings (armor is shiny silver too)** with a loud metal CLANG sound snap out from the sides (a sharp mechanical unfold, Payton: "not lightsaber, metal", original art, no trademarked names in dialogue or UI).
5. Then you **glide down slowly** and **steer**. You cannot hover forever; you always come down.

**First time only:** a short cutscene. The player is held still. The camera steps in, the belt sides open, the wings shoot out, then control returns. A flag (`quests.skybeltCine`) remembers it so it does not replay. Later uses are instant (flip, open, fly).

**Controls stay few (iPad-first):**

- Wear the belt (equipped from the backpack, or worn by default once found — Payton can confirm).
- Jump, then jump again in mid-air to open.
- Stick steers. Optional slight look-down to dive a little, look-up to flatten (still sinking).
- Jump or a single “close” can fold the wings and drop into a fall/climb grab.
- While gliding, **hide unused HUD buttons** (bomb, sword, etc.), keep only what you need.

The belt is a **hero attachment**. Build and show Payton pictures (idle, sides opening, wings out, glide pose) before it goes live. No ball or boxy primitive body parts; the belt should look thick and mechanical, sculpted.

**Save:** additive flags, for example `quests.skybelt === 1` (owned), `quests.skybeltCine === 1` (intro seen), plus trial progress flags. Old finished-game files that already have `hasGlider` (Onyx’s leaf glider) should **also receive the Skybelt** so they can use the new move. Recommendation: the leaf glider stays the late story gift (a stronger, longer glide or a different look) so the ending still feels special; the Skybelt is the early suit. Confirm with Payton.

### 5.3 Early hard quest: “The Workshop on the Wind Cliff”

Payton wants the suit from a **big, really hard quest close to the beginning**.

**Hook (still near home):** From Oakstead or the north Field you can already see a broken flying machine on a cliff — “The Workshop on the Wind Cliff,” a compact ruined lab on a plateau just outside the early heartland (north or northeast of town, past the Climbing Stones so the first climbs teach the new wall-climb). An Oakstead inventor (a new character, or Bram, who already cares about old clockwork) says a flyer hid a belt that rides the wind, and that the workshop will test you.

**When:** After the hero has the **sword** (meadow chest) so fights are fair, but **before** Green Forest is required. Optional, retryable, and clearly marked as a challenge. A player can skip it and come back; the island is kinder with the belt, but still completable on foot and by path.

**The trial (hard but fair, about 15–25 minutes, bloodless, grade-appropriate math):**

1. **The path up** — mixed ledges, a narrow path, at least one math-locked gate, and a timing or rolling-hazard beat (sparks and gears, no gore). Checkpoints on ledges. Falling sends you to the last shelf, not the very bottom every time.
2. **Workshop room 1 — The Lock.** Observation and a multi-step math lock (uses the player’s grade band).
3. **Room 2 — Clockwork sentries.** A tough but bloodless fight (constructs that collapse into harmless parts). Sword is enough; no late temple tool required.
4. **Room 3 — The Shaft.** A harder climb / platform gauntlet inside the cliff. Mid-room rest ledge.
5. **Room 4 — The Belt.** A last order or timing puzzle, then a chest with the Skybelt. Banner, backpack entry, and a short “jump twice in the air” hint.
6. **The lesson ledge** — right outside, a safe high shelf over grass. The first successful double-jump plays the open-wings cutscene, then a short guided glide to the Field.

Save each room (`quests.skybeltPath`, `skybeltR1`… or a single step counter) so Continue does not restart the whole trial. If someone is already past this point in an old save, grant the belt without forcing a replay (or let them visit for fun).

### 5.4 Phase estimate

Climbing + Skybelt + workshop quest: **8–10 work blocks** (Phase 4), after enough island height exists to make the cliff and the glide feel real. A slice of climb polish can start on a flagged prototype cliff in Phase 1.

---

## 6. World map and Oak Platforms

### 6.1 Full world map

Open the map (menu ☰ already has Map; today it leaves the overworld). The new map should:

- Show the **whole island** (coast, biomes, towns, the Far Tower, temple marks you have found, Oak Platforms).
- Show the **player** as a facing arrow, live or last-known if you opened it from an interior.
- Stay original art (the current minimap’s teal-and-outline language can grow up, or a painted chart with a moving pin).
- Let you **choose an unlocked Oak Platform** to travel to (if you have the travel song and are allowed to warp — not mid-fight, not mid-boss, not mid-trial unless we add a safe rule).
- Keep the next-temple mark from `ValeMap`.
- Be readable on an iPad at arm’s length; big touch targets.

The tiny corner minimap can stay as a locator or go away once the full map is good — Payton asked for a less cluttered screen, so the default recommendation is: **no always-on coin counter; keep a small minimap or only a compass; hearts stay.** Confirm with him.

### 6.2 Oak Platforms

Cool **stone platforms** with the **Oakstead mark** (trunk and three leaves) inlaid on the floor. A few are **unlocked at the start**; more unlock when you **finish quests** (and when you first step on a new platform, if Payton wants discover-to-unlock as well as quest-to-unlock).

**Suggested starting set (unlocked on a new file):**

- Oakstead square (home).
- A Field platform near the castle road, **not** on the Far Tower and not changing it.
- A south or west **beach** platform, so the new coast is on the early map.

**Suggested quest / discovery unlocks (one per biome, more can be added):**

- Woods lake / Blue Lake shore (after a lake or woods quest, or first visit).
- Pine forest / Deepwood edge (after Green Forest, or a woods quest).
- Hush Wood or the west lookout.
- Buried Dunes.
- North pass / highland overlook (after High Ridge, or a climb quest).
- Canyon rim lookout.
- Clock Tower spur (late).
- A platform near Sapphire’s cliff after she is woken (optional).

Stepping on a locked platform you have earned by quest lights the mark and plays a short chime. Platforms are surface-only; they do not appear inside temples.

### 6.3 Travel cutscene (not an instant cut)

Instrument: the **ocarina / flute already in the game** (Payton skipped a song-instrument question; this is the one heroes already learn). New song: **“Oakstead’s Call.”** A teacher at the first platform (Mira or Bram) can teach it, or the first unlocked platform teaches it when you stand on the mark.

Flow:

1. Open the map, pick an unlocked platform (or stand on one and play the song).
2. The hero plays **Oakstead’s Call**.
3. They **slowly dissolve / disappear** (soft particles, original, no halo).
4. Cut to the destination sky.
5. The hero **floats down slowly from high up**, arms and legs moving a little, then **lands** on the platform. Control returns after they find their feet.

Do not snap-cut. Pre-load destination terrain chunks during the dissolve so the sky-drop does not hitch or fall through an empty hole. Horse and companion stay or recall by existing rules. **Homeward Hymn** should later use this same arrival, landing at the Oakstead platform, instead of a 400 ms snap to `(0, 12)`.

### 6.4 Save fields

Additive only (same rules as the 8-temple migration):

- `quests.islandPlan === 1` (or a save version flag) so migration runs once.
- `oakPlatforms: string[]` (ids such as `"oakstead"`, `"beach-south"`). Missing on old files means “only the starting set.”
- `songs` already exists — add `"call"` (or similar) when the travel song is learned.
- Do not delete `lastExit`, `place`, `horse`, or `balloon`. If a saved `place` is in a realm we later merge, map it to the new surface coordinates or a safe mouth; if it is a dungeon, leave it alone.
- Heartland coordinates stay valid because we will not move Oakstead, the castle, or the Far Tower.

### 6.5 Phase estimate

Full map + platforms + song + cutscene: **6–8 work blocks** (Phase 6), after the island shape is real enough to chart.

---

## 7. Quiet HUD and collect popups

Payton wants the always-on coin counter and similar clutter gone. When you pick something up, a **fancy, stylish popup** should show:

- the item’s **icon**,
- how many you **have**,
- a slash,
- how many you **can hold** (the max),
- with **nice typography and animation**, not plain dumped numbers.

It should work for **every** countable item: coins (`coins` / `coinsMax`, default 100 and upgradable), arrows, bombs, seeds, apples, mushrooms, rocks, wood, fish, dungeon keys, and any later stacks. Heart pickups can show a heart icon and the heart row instead of `n/max` if that reads better.

**Recommended always-on (confirm with Payton):**

- Hearts (you must see health).
- Magic bar only once magic exists, perhaps only when it is not full / when it is in use.
- Context actions (A/B/C, talk, open) and iPad stick / buttons.
- Region name as a **banner when you enter a place**, not a permanent chip.
- “Find Pip” belongs on the map / pause menu, not a permanent chip.
- Minimap: optional or removed for a cleaner screen (see §6.1).

**Popup behaviour:** one shared component (e.g. a compact card, bottom or slight off-center so it does not cover hearts or the stick). It slides or blooms in, ticks the number up, holds ~1.5–2 s, then fades. Stack or refresh if you grab several coins quickly (show the running total, do not spawn ten cards). At max capacity, the popup can flash “full.” Use the existing original icons (the coin gem, bomb, seed, etc.), improved typography, and motion. Accessible: still has an `aria-label` with the counts.

The pause **Backpack** remains the place to study totals at leisure.

This work can ship on the **current** Field. It is a good early, standalone phase.

**Estimate:** **4–6 work blocks** (Phase A).

---

## 8. Save migration plan

Goal: nobody loses a file, items, math progress, temple clears, or a mid-dungeon place.

1. **Keep every `WorldId`.** Do not delete retired temples. Keep `migrateTemplePlan8`.
2. **Additive flags only:** `islandPlan`, `oakPlatforms`, Skybelt quest flags, travel song. Missing means “not yet,” never an error.
3. **Coordinates:** do not move the heartland origin, Oakstead, the castle, or the Far Tower. Old `place` on `meadow` with a Field `x,z` stays valid. If `place` is inside a realm we merge into the island, map that realm’s local `x,z` to the new surface spot (or the nearest door) once, then set `quests.islandPlaceMigrated === 1`.
4. **`lastExit`:** keep as a safe Continue fallback even after cuts become passes.
5. **Horse / balloon:** keep; if a point ends up in the sea, snap to the nearest shore or paddock (`horseSpotIsSafe` pattern).
6. **`hasGlider`:** do not take it away. Also grant the Skybelt to files that already finished the game, as in §5.2.
7. **HUD:** no save change required for hiding counters; capacities already live on the file.
8. **Tests:** node tests for migration (old slot → flags present, place still safe, platforms default, Skybelt grant rules), plus a Continue-from-dungeon and Continue-from-Field check. Never wipe `worldsCleared`, kit, or math.

---

## 9. Phased milestones and estimates

These are honest *work-block* guesses if we stay focused and do not pause for unrelated rebuilds. Slips are likely around iPad perf, save edge cases, and not breaking temples. The first *visible* pieces can land much earlier than the full vision.

| Phase | What Payton can play | Work blocks | Calendar (2 blocks/day) |
|---|---|---|---|
| **A. Quiet HUD** (standalone, current world) | No always-on coin pile; stylish collect popups for every stackable item | 4–6 | ~2–3 days |
| **1. Walkable island prototype** (behind a flag) | Coast, calm waves, sand, grass / pine / dry / tall-grass biomes, a first canyon and cliffs; Field still at the center; Far Tower untouched | 6–8 | ~3–4 days |
| **2. Home land on the island** | Walk from Oakstead to the Field, woods, and lake with **no outdoor fade**; ridge cuts become passes | 8–10 | ~4–5 days |
| **3. The rest of the outdoors** | Pass, dunes, hush wood, hamlet, market, sled slope as real places; temple mouths sit on the island and still fade *in* | 8–10 | ~4–5 days |
| **4. Climb + Skybelt** | Climb cliff walls; hard early Workshop quest; Skybelt double-jump, first-time wing cine, steer-glide; unused buttons hide in the air | 8–10 | ~4–5 days |
| **5. Sapphire flies anywhere** | Bell on the cliff, yawn, dragon-scale shield, ride, fly across the island and chunks, land | 4–6 | ~2–3 days |
| **6. Map + Oak Platforms** | Full-island map with your pin; starting platforms; quest unlocks; Oakstead’s Call; dissolve and sky-float arrival | 6–8 | ~3–4 days |
| **7. iPad polish** | Budget, impostors, fog, hitch-free streaming, lookout vistas, touch controls, fall/climb safety | 6–8 | ~3–4 days |

**Total:** about **50–66 work blocks**, or **4–6 weeks** of day-and-night blocks if this stays the main project. A first beach-and-biome walk can appear in about **3–4 days** (Phase 1). The HUD can appear even sooner (Phase A). Phases A and 1 can overlap if two people work, but on one executor they should be sequential (A first is a nice early gift).

Sapphire’s flight and Oak Platforms both need streamed terrain to be trustworthy, so they stay after the island exists. Climbing and the Workshop cliff need at least one real tall place (Phase 1 can include a prototype cliff; Phase 4 finishes the feel and the quest).

---

## 10. Risks and open decisions

**Top risks**

1. **Size vs iPad.** A 10 km continent will hitch or go muddy. A ~3 km island is already a big leap. Mitigate with the flag, streaming, impostors, and Phase 7 measurement on a real iPad, not only the box (SwiftShader shots are not proof of device speed).
2. **The Far Tower’s silhouette.** Tall peaks too close will make the tower look small. Keep highlands farther out; never edit the tower mesh; keep it exempt from distance cull.
3. **Streaming holes.** Teleport sky-drops, Sapphire, and horse-speed travel can arrive before chunks exist. Pre-warm along the path; hold a fade or a high camera until `heightAt` and the near ring are ready.

**Decisions for Payton / Colton**

1. **Island size.** We recommend ~3 km across, not a whole continent. Payton can still ask for “bigger” after the first walkable coast exists.
2. **Skybelt vs the ending leaf glider, and the hero pictures.** Confirm the early Workshop quest, and that Onyx’s leaf glider stays a late upgrade. The belt is on the hero — **pictures first, Payton’s yes before it goes live.** Also confirm the quest is allowed to be genuinely hard for an 11-year-old (retryable, with ledges and mid-trial saves).
3. **HUD and door fades.** Confirm hearts (and maybe a small minimap or compass) stay always-on; coins and ammo become popups only. Confirm that walking into a **house, cave, or temple door** may still fade, as long as the *outdoor* world is seamless.

Smaller follow-ups (not blockers): whether stepping on a platform unlocks it even without a quest; whether Homeward Hymn uses the new sky-drop; the exact teacher of Oakstead’s Call; whether the Skybelt is always worn after you find it.

---

## 11. What this planning pass will not do

- No game-code changes, no deploy, no push in this pass — only this document.
- No Far Tower mesh or placement changes.
- No shrinking of `WorldId`, `RESCUE_STEPS`, or temple saves here.
- No hero-mesh belt until a later reviewed pass with pictures and Payton’s yes.

## Phase 1 progress (Run 275, Nov 23 2026)

Prototype is in. Since Run 290 the island is **on by default** in the browser (`TERRAIN_REV` is 67 + the island offset). In node / tests the flag stays off.

- Turn off: open the game with `?island=0` (remembered in localStorage `numera.island` as `"0"`); turn on again with `?island=1` or by clearing that key.
- Debug hops: `?isle=beach|canyon|windcliff|peak|lookout|pines|dry|tallgrass|rim` (add `&island=0` only if you have turned the island off).
- Code: `src/game/world3d/island/islandShape.ts` (pure shape math, biomes, walking rule, pines, paint),
  `src/game/world3d/island/islandArt.tsx` (sea, pines, tall grass, Wind Cliff pennant, hops, stats);
  hooks in `field.ts`, `lush/grid.ts`, `lush/terrain.tsx`, `ridgeData.ts`, `meadowArt.tsx`, `WorldCanvas.tsx` — all gated by `ISLAND_ON`.
- Tests: `scripts/island-shape.test.mjs` (heartland heights unchanged, coast ring, no inland sea, peak/canyon/cliff sizes, ramp walkable, lookouts flat, walk rules, pines).
- Skybelt spot reserved: `WIND_CLIFF` (520, 540), top ~74 m, sheer south face, pennant marker.

Known gaps: ridge wall still closes the heartland (Phase 2 passes); cliffs are heightfield only (no rock meshes/props);
no canyon river; legacy far props sit on the new terrain; lookout view back at the Field hits ~1800 draw calls / 1M tris
on low (needs impostors); saves made on the island with the flag on load onto old far terrain with it off; no real-iPad fps yet.

### Run 278 (Nov 23 night)
- Old tan backdrop peaks outside the ridge are hidden with the flag on (`ridges.tsx`).
- The pale see-through rectangles in the dusk sky were the shader stars filling whole sky cells; stars are now small soft points (`lush/sky.tsx`, affects flag-off too — a fix).
- Lookout draw calls: FogCull's speck rule is 4x stronger past 260 m while the camera is out on the island; ridge arches and rockfalls are baked with StaticMerge; the grotto nook sleeps past 260 m. Lookout (low tier, SwiftShader) ~1780 → ~800 calls.
- Rocks: `islandRocksCell` (pure, tested) + `island/islandRocks.tsx`: chiselled cliff slabs bedded into steep faces and loose boulders in the mountains/mesa/badlands, 4 instanced draws, cell-cached, distance-limited.
- Canyon river: one soft-banked flowing ribbon down the canyon floor to the sea.

## Phase 2 progress (Run 279, Nov 24 2026 night, flag only)

- **Four open-sky ridge passes** (`ISLE_PASSES` in `island/islandShape.ts`), clear of every hub exit plus the saddle ramp
  (test-checked): The Wind Road (0.63 rad, ENE toward the Wind Cliff), The Shore Gap (-1.02, SSE toward the beach),
  The Pinewood Cut (π, W toward the pines), The Highland Cut (1.92, NNW toward the mountains). Half-widths 0.058-0.06 rad
  (~28-30 m wide gaps). Hub exits still fade as before.
- **Walk-through:** `collideRidge` lets you through a pass (`islePassAt`, 0.016 rad edge pad); a straight probe from 30 m
  inside to 30 m outside is clear for all four. Walk banner shows the pass name. No fade, no load.
- **Ground:** with the flag on, `fieldBowl` eases its 7 m rise back down over 50 m outside the wall instead of stopping
  dead at rad+6 (that was a 7-9 m drop the wall used to hide). Measured Pinewood walk: 8.1 m at the wall, 0.1 m at +83 m.
- **Look:** the ridge crest saddles down to the ground into each pass (`islePassNotch`, 0.075 rad ramp), so the cut is the
  same subdivided ridge rock with no hollow strip ends; nine chiselled talus rocks per side (StaticMerge, one batch).
- **iPad:** flag on + low graphics subdivides the ring once instead of twice (~1/4 of ~330k ridge triangles).
- **Gaps:** outside each pass is the old flat outer ground until the island rises (~560 m out); no roads/paths yet.
  The Shore Gap's outside is near the hidden-west caves' land, so it is a shortcut around them on the flag build.
  Looking back in from outside the south can cost ~1.7k draw calls (whole heartland in view). The scripted walk check
  only steered cleanly through the Pinewood Cut (the test harness's camera-relative keys drift); the other three are
  verified by collision probe and shots, not a full scripted walk.

### Run 280 (Nov 24 2026 day, flag only)
- **Run 279 verified:** live `current/version.txt` = a725b844 (release 20261124T073241Z-a725b84); tsc clean, npm 622/622.
  Flag-off check: every Run 279 path is behind `ISLAND_ON` (`islePassAt` returns null, `PassTalus` and the 1-level
  subdivide are gated); a flag-off walk at the Pinewood Cut angle is stopped by the wall 12 m short
  (`screenshots/run280/flagoff_pinewood_*.jpg`). Flag-on walk through the Pinewood Cut: no fade, banner at the wall,
  out onto open ground (`screenshots/run280/payton/pass_pinewood_*.jpg`, script `screenshots/_r280passwalk.mjs`).
- **Walk-out hub cuts:** with the flag on, the six hub cuts whose place is on the same ground just past the wall
  (`walkOut: true` in `fieldHub.ts`: The Mountain Pass, The Veil Pool, Hush Wood, Hidden Hamlet, Far Pond, The Buried
  Dunes) no longer fade — you walk out to the place; the banner names the cut; crossing it still sets `lastExit` for
  Continue. Their return disks never arm (they only arm after a fade). Realm cuts (Sled Hill, Mossy Hollow, Waystone
  Hollow, Oldroot Cave, The Market) and Castle Road (it lands back inside the Field) still fade. Flag off: unchanged
  (dunes walk-out still fades, checked in the browser).
- Proof: `screenshots/_r280walkout.mjs` (steers out through each cut to the old fade landing spot): all six arrive with
  no fade (dunes 24 s, hamlet 21 s, mountain pass 18 s, veil 39 s, hush 66 s, far pond 76 s at SwiftShader speed).
  Test: "Phase 2 walk-out cuts" in `scripts/island-shape.test.mjs`.
- **Gaps:** the walk to Far Pond passes the old dark box-like range props north of the ring (they were only ever seen
  after the fade); the dunes pocket by the cut is mostly grass. Next (done in Run 281): Castle Road cut, then the realm
  pockets as real places (Phase 3), and cleaning up the legacy far props on the flag build.

### Run 281 (Nov 24 2026 day, flag only)
- **Castle Road walk-out:** with the flag on, the southwest hub cut (`id: "castle"`, `walkOut: true`) no longer fades.
  You walk out through the opening; the banner names it Castle Road; crossing it still sets `lastExit` for Continue.
  The old fade hopped back inside the Field to the Oakstead Field south gate at `(0, 42)` — that hop is flag-off only
  now, and the return disk at `(16, 40)` never arms on the flag build (it only arms after a fade). Realm cuts (Sled
  Hill, Mossy Hollow, Waystone Hollow, Oldroot Cave, The Market) still fade. Flag off: unchanged (walk into the
  Castle Road cut still fades and lands at `(0, 42)`, checked in the browser).
- Proof: `screenshots/_r281castle.mjs` (sprint out through the cut): flag on, no fade, `lastExit=castle`, arrived
  ~22 m past the wall at (-232.5, -112.3) in 21 s (SwiftShader). Flag off: fade at +2.9 m, land at (0, 42).
  Shots: `screenshots/run281/payton/on_1b_lookout.jpg`, `on_2_through.jpg` (banner), `on_3_outside.jpg`.
  Flag-off fade frame: `screenshots/run281/off_3_outside.jpg`. Test: "Phase 2 walk-out cuts" now includes castle.
- **Gaps:** the floor of the cut is grass, not a brick or dirt road (a faint path sits off to the right outside).
  The next leftover from Run 280 (dark box-like range props on the Far Pond walk, and grass at the dunes cut) is
  done in Run 282. Then Phase 3 (realm pockets as real places).

### Run 282 (Nov 24 2026 day, flag only)
- **Far Pond props:** the dark boxy `Ribs` and `Mouth` frames on the old mountain-range openings (PASS, CAVE, MINE,
  CLEFT) are hidden with the flag on. The faceted range rock itself stays. Flag off: the frames still draw (checked
  at the cave mouth, `screenshots/run282/flagoff/off_pond_ribs.jpg`).
- **Buried Dunes sand:** a soft sand disc (`duneSand` in `islandShape.ts`, solid to 48 m, fade to 76 m around
  `DESERT_AT` / `DUNE_POCKET` 258,-120) now reaches the southeast ridge cut (~59 m). Terrain is painted sand and
  grass is suppressed, flag only. The old 28 m sand plate is unchanged for flag-off. Heartland, Oakstead, the keep,
  and Far Pond stay clear (tested).
- **Castle Road floor (cheap extra):** with the flag on, a packed-dirt path runs through the southwest cut. Flag off:
  the cut floor is still grass (`screenshots/run282/flagoff/off_castle_cut.jpg`).
- Terrain revision: island offset 1000 → 1001 so flag-on chunks rebuild. Test: "Run 282" in `scripts/island-shape.test.mjs`.
  Proof shots: `screenshots/run282/payton/walkout_pond_clean.jpg`, `walkout_dunes_cut.jpg`, `walkout_dunes_sand.jpg`,
  `walkout_castle_path.jpg`.
- **Gaps:** Far Pond's water is still easy to miss from the south-bank landing — the old range wall sits across
  z≈266–334, and the pond is at (-248, 310). Distant pale ruin-like arches still show on the far hills (not the dark
  box frames this pass hid). Next (started in Run 283): Island Plan Phase 3 (realm pockets as real places on the island).

### Run 283 (Nov 24 2026 day, flag only) — Phase 3 starts: Sled Hill
- **Sled Hill on the island:** with the flag on, the east hub cut (`id: "east"`, `walkOut: true`) no longer fades.
  You walk out The Stone Road and can keep going, on foot, to a real snow hill on the surface. The hill lives at
  `ISLE_SLED` (290, 215): just east of the ridge (west clip 256) and **north of the Giant Tree** (312, 72) and its
  valley, so those landmarks stay clear. The run still goes +z, top ~15 m, easing down to the low land. The west
  bank is opened so the hill does not wall off the approach; the snow mesh is clipped at the ridge and at the
  south lip. `onSledHill()` drives sledding, collision, and the keeper while you are standing on that snow
  (or in the old far realm). Walking onto the snow banners "Sled Hill" (the cut itself is still "The Stone Road").
  The bottom tunnel does not fade you home when you are already on the surface. Flag off: unchanged — the east
  cut still fades to the far realm at (4400, 4400), checked in the browser (`screenshots/run283/flagoff/off_3_outside.jpg`
  is the fade-to-black frame).
- Terrain revision: island offset 1001 → 1002. Test: "Phase 3 Sled Hill" in `scripts/island-shape.test.mjs`.
  Proof: `screenshots/_r283sled.mjs` (sprint out the cut, no fade, banners Stone Road then Sled Hill, lastExit=east)
  and `screenshots/_r283reshoot.mjs`. Payton shots: `screenshots/run283/payton/walkout_{1_approach,2_through,3_hill,4_downhill}.jpg`.
- **Gaps:** there is no path yet from the cut to the hill (~120 m north past the Giant Tree). Grass still pokes
  through the snow on the lower slope. The Field tunnel mound (`SledGate` at 140, 70) still fades to the hill
  as a leftover shortcut. The surface hill does not use the snow-outfit cold hazard (the far realm still does).
  Far Pond water visibility is still a leftover from Run 282, not in this ship. Remaining pockets: Mossy Hollow,
  Waystone Hollow, Oldroot Cave, The Market.

### Run 284 (Nov 24 2026 day, flag only) — Sled Hill snow and the Stone Road path
- **Grass through the snow:** with the flag on, `isleSledCover` kills 3D grass and flowers on the hill, and the
  ground under the snow is painted white so green does not show through. The snow mesh sits 8 cm above the ground.
  Flag off: unchanged (the far realm already had its own snow).
- **Path to the hill:** a packed-dirt trail (`ISLE_SLED_PATH`) runs from the Stone Road cut (~246, 4.3) north to the
  south lip of the hill (~290, 118), east of the ridge and west of the Giant Tree. Flag off: the cut floor is still
  grass (`screenshots/run284/flagoff/off_cut.jpg`).
- The old back cliff that boxed in the loading-zone hill is hidden with the flag on, so you can walk up from the
  south (the igloo stays). The south approach still rises fairly quickly (~10 m over ~10 m near the lip).
- Terrain revision: island offset 1002 → 1003. Test: "Run 284" in `scripts/island-shape.test.mjs`.
  Payton shots: `screenshots/run284/payton/before_downhill.jpg`, `after_downhill.jpg`, `after_cut_path.jpg`,
  `after_path_mid.jpg`.
- **Gaps:** a little green can still show at the far edge where the snow meets the mountain. The south lip is a
  short steep rise. The Field tunnel mound still fades to the hill. Far Pond water visibility is still outstanding.
  Remaining pockets: Mossy Hollow, Waystone Hollow, Oldroot Cave, The Market.

### Run 285 (Nov 24 2026 day, flag only) — Phase 3: Mossy Hollow
- **Mossy Hollow on the island:** with the flag on, the south hub cut (`id: "south"`, `walkOut: true`) no longer
  fades. You walk out The Hollow and keep going, on foot, to a real mossy glade on the surface. The glades live at
  `ISLE_GLADES`: Mossy Hollow (45, -225, r=17) and Owl Glade (40, -278, r=15), just south of the cut, west of the
  vale river, on natural ground (the old far-realm floor at y=5 is not stamped here). A packed-dirt trail
  (`ISLE_DEEP_PATH`) runs from the cut to the north gap of Mossy Hollow. The north tree-gap is open (the old home
  log is a ghost, so it does not block the walk-in); a real log still joins the two glades to the south. `onDeepwood()`
  drives collision, mushrooms, and the stump chest on the surface (or in the old far realm). Walking into each glade
  banners "Mossy Hollow" / "Owl Glade" (the cut itself is still "The Hollow"). Logs do not fade when the flag is on.
  The ground in the glades is tinted moss-green (`isleDeepCover`).
- **Walkable mouth:** The Hollow sits on Oakstead's r=88 field-bowl cut, which left a ~7 m grassy wall in the gap.
  With the flag on, `fieldBowl` is notched through that opening so the walk is a path, not a cliff. Flag off:
  unchanged — the south cut still fades to the far realm at (6000, 6000).
- Terrain revision: island offset 1003 → 1005. Tests: "Phase 3 Mossy Hollow" in `scripts/island-shape.test.mjs`;
  `scripts/waystone.test.mjs` stubs `ISLAND_ON` so it can still load `deepShape.ts`.
  Proof: `screenshots/_r285moss.mjs` (sprint out the cut, no fade, banners The Hollow then Mossy Hollow) and
  `screenshots/_r285retake.mjs`. Payton shots: `screenshots/run285/payton/walkout_{1_approach,2_through,3_hollow,4_inside,5_owl}.jpg`.
- **Gaps:** the home-wood south log (`FOREST` / `DEEP_IN`) still fades to the far glades as a leftover shortcut,
  like `SledGate`. The root arch to Sun Hollow still fades once you walk into the open mouth (a cave/temple fade is
  allowed). A Grove Lizard often wanders the Field side of this cut (cleared from Payton frames). The owl statue
  can be easy to miss behind the pool rim. Sled Hill leftovers (green at the snow/mountain edge, the steep south lip)
  were not in this ship. The dark boxy block on the Stone Road path in `after_path_mid.jpg` is the pre-existing
  Giant Tree (box trunks, roots, and mouths in `giantTree.tsx`), not new island art; a cheap cylinder on the main
  shaft still left the boxy roots and mouths, so the tree was left as it was. Far Pond water visibility is still
  outstanding. Remaining pockets: Waystone Hollow, Oldroot Cave, The Market.

### Run 286 (Nov 24 2026 day) — soft fireflies + prettier Owl Glade
- **Fireflies / motes:** the Deepwood points used a bare `pointsMaterial` (no map), so they read as big pale
  squares in Mossy Hollow and Owl Glade. They now use a soft radial sprite, size-attenuated, additive, a little
  smaller. **This is a shared particle** — the same `Fireflies()` draws in the flag-off far-realm Deepwood as well.
  Called out because it is not flag-only.
- **Owl Glade:** the pool and owl were hugging the north tree-wall, so the glade read as a tiny pool jammed against
  a flat cliff in a dark frame. The pool now sits in the open middle (slightly larger), the stone owl stands on a
  round plinth beside it facing the north walk-in, a dirt path stops short of the water, and soft light shafts plus a
  small fill light open the clearing. The boxy plinth is gone. **Shared art** (same `OwlGlade()` in the far realm).
- No terrain-revision bump (no ground-height change). Test: "Run 286" in `scripts/island-shape.test.mjs` (628 tests).
  Payton shots: `screenshots/run286/payton/mossy_inside.jpg`, `owl_clearing.jpg`, `owl_statue.jpg`.
- **Gaps:** a tree trunk can still clip the left of the wide owl frame. The home-wood south log still fades to the
  far glades. Giant Tree boxiness and Sled Hill leftovers are unchanged. Far Pond water visibility is still
  outstanding. Next (Payton's pick, before Waystone / Oldroot / Market): rocky cliffs and a canyon river, flag only.

### Run 287 (Nov 24 2026 day, flag only) — rocky cliffs and a canyon river
- **River to the beach:** the mid-canyon ribbon is no longer a ruler-straight canal. It meanders slightly, stays
  narrow enough that you can walk the sandy banks, then flares on the sand and fades into the ocean. `CANYON_RIVER`
  keeps the floor run until an explicit shoreline at (1560, 291) and a short sea join at (1640, 280). The height cut
  (`CANYON_RUN`) is unchanged, so mid-canyon depth and the rim lookout stay as they were. Shader streaks are softer
  so they do not read as lane lines.
- **Layered, faceted walls, no boxy rim slabs:** cliff stones on steep faces are smaller, denser, and bedded under
  the uphill rim. A rim-lip test skips standing stones in the grass at the top of a cut. Canyon / mesa faces get
  warmer layered color bands (`islandPaint.wall`, only on steep slopes — the grassy mesa top is left alone). Steep
  faces stay bare of grass. A small pile of faceted stones marks the rim lookout (`isle:rim-cairn` at 820, 640).
  Wind Cliff and the Far Tower were not touched.
- Terrain revision: island offset 1005 → 1006 (paint and lush). Test: "Run 287" in `scripts/island-shape.test.mjs`.
  Payton shots: `screenshots/run287/payton/floor.jpg`, `rim.jpg`, `mouth.jpg`.
- **Gaps:** the river still meets the sea as a soft ribbon, not a wide natural delta, so the join can look a little
  rectangular from some angles. A few wall stones sit slightly off the terrace faces when you look straight across
  the cut. The home-wood south log, Giant Tree boxiness, Sled Hill leftovers, and Far Pond water visibility are
  unchanged. Next: Waystone Hollow, then Oldroot Cave, then The Market, one at a time.

### Run 288 (Nov 24 2026 day, flag only) — Waystone Hollow as a real place
- **Waystone Hollow on the island:** with the flag on, the NE hub cut (`id: "ne"`, `walkOut: true`) no longer fades.
  You walk out through the ridge gap, on a dirt path and a gentle ramp (Field floor ~3 m up to the hollow at 5.35 m),
  into a real tan-cliff clearing just past the cut (`ISLE_WAY` at 132.6, 192.9). Garrow, the Waystone, the stone wolves,
  the camp, and the shaft all sit there on the surface. `onWaystone()` / `watchIsleWay()` / `collideWay()` run on the
  surface in the tight zone (`WAY_R + 4`). Walking back out the south gap is just walking, no fade. The far-realm slot
  boxes and the black plane are hidden so they do not sit in the ridge opening. Flag off: unchanged — the NE cut still
  fades to the far pocket at (6800, 6800), and `WAY_FLOOR` stays 30.
- **Leftover fades:** the original Field rock gap (`GAP`, by the castle-road gate) and the later far gap (`FAR_GAP`)
  still fade/hop into the hollow (they land on the island site when the flag is on). Same kind of leftover shortcut as
  the home-wood south log.
- **River mouth (cheap extra):** the canyon ribbon flares a little wider on the sand (`q > 0.72`, half up to 22 m). It
  is still a soft ribbon, not a wide natural delta.
- Terrain revision: island offset 1006 → 1008 (ramp + path). Tests: "Run 288" and the Phase 2 walk-out list in
  `scripts/island-shape.test.mjs`. Payton shots: `screenshots/run288/payton/walkout_1.jpg`, `walkout_2.jpg`,
  `inside.jpg`.
- **Gaps:** the ridge opening has a low stone ceiling (the wall's underside). The hollow's packed floor reads a little
  paler than the grass around the disk edge. The original Field gap still fades. Far Pond water, Sled leftovers, and
  Giant Tree boxiness are unchanged. The river mouth is only a modest flare. Next: Oldroot Cave, then The Market.

### Run 289 (Nov 24 2026 day, flag only) — Oldroot Cave mouth, PARKED (not deployed)
- Work is committed and tested (`tsc` clean, 631 tests) but was parked before screenshots or deploy, after
  Payton asked to pause places and dungeons and focus on a realistic look. Live stays Run 288. Do not deploy
  this until walk-out shots are taken and inspected. The Market was not started.
- **Cave mouth on the island:** with the flag on, the NW hub cut (`id: "nw"`, `walkOut: true`) no longer fades.
  You walk out through the ridge gap, on a dirt path, to a real cave mouth just past the lip (`ISLE_MOUTH` at
  -142.6, 151.6, facing the cut). A small level terrace (`ISLE_MOUTH_FLOOR` = 8 m) sits under the crag so the
  throat is even. Walking into the mouth still fades into the cave interior at `CAVE_AT` (a true inside-the-rock
  room; the plan allows that fade *in*). Leaving the cave returns you to the mouth you entered. The original
  Field mouth at (-86, -16) stays in place as a leftover second entrance, and the Vale map pin moves to the
  island mouth when the flag is on. Flag off: unchanged — the NW cut still fades straight to the interior, and
  only the Field mouth exists.
- **Waystone floor (cheap extra):** the packed hollow floor tints toward the surrounding island grass at the
  disk edge, so the clearing blends into the turf instead of reading as a pale patch.
- Terrain revision: island offset 1008 → 1009 (terrace + path). Tests: "Run 289" and the Phase 2 walk-out list
  in `scripts/island-shape.test.mjs`.
- **Gaps:** not visually verified. The cave interior is still the far-realm room (boxy walls, fade-in). The
  leftover Field mouth still fades into the same cave.

### Run 290 (Nov 24 2026 day) — island on by default in the normal game
- The big island is on for everyone: no `?island=1` needed. `?island=0` still turns it off and is remembered
  (`numera.island` = `"0"`). Node / tests stay flag-off, so existing height tests are unchanged.
- **Safe load:** old saves taken in a far-off Waystone / Sled / Mossy Hollow / Owl Glade pocket are remapped to
  the real island landing (`remapIsleSave`). Market, the Stockade, and the Oldroot interior stay at their far
  coords and keep their realm. The cave interior gets a stable floor (`CAVE_FLOOR`) so the island sea cannot
  swallow it. New games still start at the home-wood ladder. Death still wakes you in Oakstead.
- Parked Run 289 (the NW Oldroot mouth) becomes live with this, because the island is no longer hidden behind
  a query flag. It was not visually verified at park time.
- Tests: "Run 290" in `scripts/island-shape.test.mjs`. tsc clean, 632 tests.
- Shots (plain URL, no query): `screenshots/run290/payton/fresh_start.jpg`, `loaded_save.jpg`, `walkout_cut.jpg`.
  A close-up of the new NW crag was attempted (`oldroot_mouth.jpg`) but the camera sat in the ridge rock;
  the cut shot is the verified view of that exit.
