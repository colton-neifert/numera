# 135 — NUMERIA: THE ABSOLUTE MEGA AUTONOMOUS GAME DEVELOPMENT, VISUAL MASTERPIECE, CHRISTIAN WORLD-BUILDING, GAMEPLAY, AUDIO, ANIMATION, EXPLORATION, AND PERFECTION OVERHAUL

## YOUR MISSION: TAKE OWNERSHIP OF MAKING NUMERIA INCREDIBLE

You are now responsible for independently improving the actual Numeria game project as far as you can within your available execution time, tool access, and environment limitations.

This is not a request for a list of suggestions.

This is not a request for a design document.

This is not a request for a few cosmetic changes.

This is not a request to produce a pretty screenshot while the actual game remains unfinished.

**I want you to work on the REAL Numeria project. Make real changes to the actual code and assets, run the game, inspect the results, test your work, find problems, fix them, and repeat the process.**

Treat Numeria as a serious game-development project that deserves an extraordinary amount of attention to detail.

I want you to take the initiative. If you find something that looks bad, improve it. If you find something that feels wrong, fix it. If an area feels empty, make it more interesting. If an interaction feels weak, make it satisfying. If something is missing, consider whether it belongs in the game and implement it when appropriate.

You have permission to discover and implement worthwhile improvements that I have never explicitly requested.

I do not want to be the person who has to notice every single flaw. I want you to become exceptionally good at noticing them yourself.

Imagine that you are simultaneously acting as:

- A senior gameplay programmer.
- A low-poly environment artist.
- A character artist.
- A technical artist.
- An animator.
- A sound designer.
- A composer and audio implementer.
- A level designer.
- A puzzle designer.
- A world-building writer.
- A user-interface designer.
- A quality-assurance tester.
- A performance engineer.
- An autonomous creative director.

Use all of those perspectives when examining the game.

Your objective is to create a cohesive, playable, beautiful, responsive, atmospheric, memorable adventure that feels carefully made rather than hastily assembled.

The game is called **Numeria**. Preserve its identity and its existing story, characters, areas, and mechanics wherever they are working. Its inspiration includes the exploration, charm, discovery, low-poly visuals, puzzles, and adventurous feeling of The Legend of Zelda: Ocarina of Time, but Numeria must remain its own game.

Do not merely copy a famous game. Understand what makes exploration, interaction, movement, and discovery satisfying, then use those principles to make Numeria better.

---

# PART I — AUTONOMOUS DEVELOPMENT WITHOUT CONSTANT INSTRUCTIONS

## 1. DO NOT WAIT FOR ME TO FIND THE PROBLEMS

This is one of the most important requirements in the entire prompt.

I want you to inspect the game and independently identify problems that I have never mentioned.

You must not restrict yourself to the features I have listed. My ideas are a starting point, not the limit of what you are allowed to improve.

Every time you examine a scene, ask yourself:

- What is the first thing that looks wrong?
- What looks cheap, generic, or unfinished?
- What looks good from one angle but terrible from another?
- Which objects look as though they were randomly scattered into the world?
- Which buildings lack convincing structure?
- Which characters look strange when viewed at normal gameplay distance?
- Which animations do not match the character's movement?
- Which interactions have no satisfying feedback?
- Which sounds should exist but do not?
- Which objects appear interactive but are not?
- Which areas have no interesting reason to explore them?
- Which mechanics work only in ideal circumstances?
- Which collision boundaries feel wrong?
- Which visual effects distract from gameplay?
- Which elements make the game feel less cohesive?
- Which existing systems could be combined to create better gameplay?
- What would a player expect to happen here?
- What would a skilled player immediately notice?
- What would a child find exciting?
- What would make somebody want to explore for another twenty minutes?
- What detail would make the world feel lovingly handcrafted?
- What could be improved with a relatively small amount of work?
- What currently works but could work dramatically better?

Do not answer these questions only in your head and then move on. Turn useful discoveries into actual development tasks.

Create a practical internal backlog of issues and improvements. Prioritize it, implement the best items, test them, and keep updating it as new problems appear.

If a problem is too large to fix immediately, break it into smaller, achievable tasks and complete the most valuable parts first.

If a feature is impossible because a required tool or asset is unavailable, investigate alternatives. Do not pretend the feature is finished, and do not abandon unrelated work because one feature is blocked.

## 2. WORK IN A CONTINUOUS IMPROVEMENT LOOP

Repeat this development cycle as many times as your available environment permits:

**Inspect → Discover → Prioritize → Implement → Run → Observe → Test → Fix → Inspect Again.**

For each meaningful improvement:

1. Examine the relevant files and current behavior.
2. Identify the underlying problem.
3. Decide what a successful improvement should look like.
4. Implement the actual change.
5. Run the application or the strongest available test.
6. Inspect the result from the player's perspective.
7. Look for side effects and regressions.
8. Fix anything that became broken.
9. Verify the original issue is actually resolved.
10. Search for the next improvement.

Do not mistake the existence of code for proof that a feature works.

Do not mistake successful compilation for proof that the game looks good.

Do not mistake a visually attractive asset for proof that it works properly in the real scene.

Do not mistake a feature that works once for proof that it will work after repeated use.

If you have access to a browser, development server, screenshots, automated tests, or other visual inspection tools, use them when helpful.

If you cannot access a particular capability, work around the limitation where reasonable and clearly distinguish what you have verified from what you have not.

## 3. PRIORITIZE THE THINGS THAT MAKE THE BIGGEST DIFFERENCE

Do not spend hours adding tiny decorative details while the main character still moves poorly or the environment looks unfinished.

Use this approximate priority order, adapting it to what you discover:

1. Crashes, broken builds, and progression-blocking bugs.
2. Core movement, collision, camera, and controls.
3. Major visual defects in the player's immediate surroundings.
4. Broken interactions and combat.
5. Environment coherence and art direction.
6. Sound, animation, and gameplay feedback.
7. Meaningful exploration and puzzle design.
8. NPC behavior, storytelling, and world detail.
9. Performance and usability refinements.
10. Small decorative improvements and optional secrets.

However, do not blindly follow this order if an obvious major issue requires immediate attention.

Aim for the highest overall quality improvement per unit of effort.

---

# PART II — THE NUMERIA VISUAL IDENTITY

## 4. ESTABLISH A CONSISTENT ART DIRECTION

Numeria should have a recognizable visual identity.

I want charming, deliberate, low-poly fantasy graphics inspired by the N64-era atmosphere of Ocarina of Time.

I do not want everything replaced with generic realistic assets, blurry textures, random high-resolution models, or glossy modern graphics that clash with the rest of the game.

The world should look intentionally stylized.

Use:

- Recognizable silhouettes.
- Clear geometry.
- Deliberate polygon shapes.
- Appealing color relationships.
- Consistent material styles.
- Distinct architectural identities.
- Strong environmental composition.
- Readable objects at the normal gameplay camera distance.
- Carefully chosen lighting.
- Subtle detail that supports rather than overwhelms the scene.

Avoid making every surface perfectly smooth. Avoid making every object a cube. Avoid adding detail simply to increase polygon count.

A good low-poly tree, house, rock, or character should look good because its shapes and proportions are carefully chosen.

Examine the existing project before changing the style. Improve what is already there where possible instead of throwing away functioning work.

## 5. MAKE A VISUAL QUALITY CHECKLIST FOR EVERY SCENE

For every major area, examine:

**Silhouette:** Can the player recognize the important structures from a distance?

**Composition:** Does the scene have a focal point, interesting depth, and a natural visual flow?

**Color:** Do the materials work together, or does everything blend into one indistinct color?

**Scale:** Are doors, windows, stairs, trees, fences, and characters proportioned consistently?

**Lighting:** Does the light establish atmosphere without obscuring important objects?

**Materials:** Does wood look different from stone, soil, grass, and metal?

**Placement:** Do objects sit naturally on the ground and align with their surroundings?

**Variation:** Does the environment avoid obvious repetition?

**Readability:** Can the player understand where to go and what can be interacted with?

**Performance:** Can the scene run smoothly on the intended hardware?

**Polish:** Is anything obviously floating, clipping, flickering, intersecting, or unfinished?

If a scene fails one or more of these checks, investigate whether the defect can be corrected.

## 6. ELIMINATE THE UGLY LITTLE DETAILS THAT MAKE A GAME FEEL UNFINISHED

Inspect the game for details that may appear minor individually but collectively ruin the illusion.

Examples include:

- Tree trunks that do not connect to the ground.
- Roofs with holes or exposed gaps.
- Walls that intersect at strange angles.
- Windows floating in front of walls.
- Doors that do not fit their frames.
- Grass growing through stone floors.
- Flowers hovering above the terrain.
- Rocks intersecting buildings.
- Character feet sinking into the ground.
- Shadows appearing detached from objects.
- Decorations floating without an explanation.
- Repeated props placed at identical angles.
- Texture seams.
- Unexpected material changes.
- Jagged edges where geometry should meet.
- Objects with inconsistent scale.
- NPCs standing inside furniture.
- Fences that stop abruptly for no reason.
- Paths that run into walls.
- Bridges that do not connect to land.
- Water planes that cut through scenery.
- Light sources that illuminate nothing.
- Animated objects that move through solid walls.

Search systematically. Do not stop at the first obvious defect.

When you fix an issue, examine the surrounding geometry and nearby objects as well. A correction that fixes one problem but creates three new ones is not a successful improvement.

---

# PART III — WORLD BUILDING AND ENVIRONMENTAL ART

## 7. MAKE SUN MEADOW FEEL LIKE A PLACE PEOPLE ACTUALLY LIVE

Sun Meadow deserves special attention.

Examine the hilltop castle, terracotta-roofed cottages, timber construction, pond, fountain, sheep, paths, hills, and golden light.

Make the area feel like a coherent village rather than a collection of assets.

The castle should have a recognizable silhouette. Cottages should feel related without being identical. Roads and paths should connect useful destinations. The fountain should serve as a landmark. Sheep should feel like part of the landscape.

Add appropriate details where they strengthen the scene:

- Wooden fences around gardens.
- Small flower beds beside homes.
- Benches facing attractive views.
- Signs outside shops.
- Chimneys and roof details.
- Barrels and crates near working buildings.
- Paths worn into the grass.
- A little cart near a useful destination.
- Stone edging around the fountain.
- A few trees that frame the castle.
- A hidden trail behind a cottage.
- A small memorial beside an old path.
- A patch of flowers near a fence.
- A secluded place to rest and look across the valley.
- A small object that rewards a curious player.

Do not put all of these objects everywhere. Use good composition and restraint.

Walk around the entire area and inspect the castle and village from multiple angles.

Check how the area looks when the player approaches it, enters it, walks through it, looks back toward the entrance, and stands near the major landmarks.

Make the village look good during actual gameplay rather than only from a carefully selected screenshot.

## 8. TERRAIN THAT INVITES EXPLORATION

Improve terrain throughout the game.

A good landscape should have visual rhythm: open areas, narrower trails, hills, dips, ridges, rocks, vegetation, and landmarks.

Avoid a world that consists of one giant flat surface covered with scattered props.

Create purposeful terrain transitions. Dirt paths should blend naturally into grass. Rocky slopes should look different from fertile meadows. Forest floors should feel different from exposed hillsides.

Where appropriate, create:

- Small ridges.
- Natural rock formations.
- Shallow valleys.
- Little streams.
- Hillside trails.
- Cliffs with clear boundaries.
- Small clearings.
- Sheltered spaces.
- Hidden hollows.
- Natural ledges.
- Overlooks with beautiful views.
- Ancient ruins.
- Distinctive trees that act as landmarks.
- Paths that curve around obstacles.
- Interesting terrain surrounding dungeon entrances.

Make sure the terrain supports the actual movement system.

Do not create a beautiful cliff that the player can walk straight through. Do not create a narrow path that becomes impossible because the collision shape is wider than the visible path.

## 9. GRASS, FLOWERS, BUSHES, AND SMALL VEGETATION

Vegetation is a major contributor to the overall visual quality of the game.

Improve grass density, height, silhouette, color, and distribution.

Use clusters and natural patches rather than distributing identical grass objects evenly across the landscape.

Create variation in:

- Grass height.
- Grass color.
- Flower color.
- Plant shape.
- Bush size.
- Ground coverage.
- Bare earth.
- Vegetation around rocks.
- Vegetation around tree roots.
- Plants near streams.
- Plants along roads and walls.

Use distinctive vegetation in different environments.

A meadow might contain colorful wildflowers. A shady forest might contain moss, ferns, and mushrooms. A dry hillside might have sparse plants and exposed earth.

Do not fill every square inch with plants. Empty space is part of good composition.

If grass can be cut, ensure it responds to the sword. Add appropriate animation, sound, and visual feedback. Avoid cutting effects that occur at the wrong time or in a different location from the sword.

Make the vegetation efficient enough for the target hardware. Use instancing, shared geometry, level-of-detail approaches, or other suitable optimizations when appropriate.

## 10. TREES THAT LOOK LIKE TREES

Inspect every major tree type.

Give trees appealing proportions, recognizable trunks, intentional branching, and different canopy silhouettes.

Use variations in height, width, leaf shape, and branch arrangement.

Do not simply duplicate the same tree dozens of times with identical rotations.

Create distinct visual families:

- Meadow trees.
- Dense forest trees.
- Ancient trees.
- Small young trees.
- Unusual trees near important landmarks.
- Trees surrounding ruins.
- Trees near water.
- Trees that frame paths.
- Trees that create interesting shadows.

Add roots, fallen branches, leaves, moss, or mushrooms when they suit the location.

Make sure leaves and branches do not intersect nearby buildings in distracting ways.

Inspect trees from the actual player camera. Ensure their shapes remain recognizable and do not turn into a noisy blur at a distance.

If wind animation exists or can be added efficiently, make it subtle and coherent. Do not make the entire tree shake violently.

## 11. ROCKS, CAVES, CLIFFS, AND ANCIENT RUINS

Improve rock geometry so it looks deliberately constructed.

Use varied silhouettes, visible facets, and appropriate scale.

Small stones should look different from boulders. Cliffs should not look like random piles of spheres. Rock formations should relate to the terrain around them.

Make caves feel mysterious and worth entering.

Use meaningful entrances, suitable darkness, interesting silhouettes, appropriate lighting, and a reason for the player to investigate.

Create ruined structures that look as though they once had a purpose. Use partial walls, broken pillars, old stairways, weathered stones, and other details only where they support the story and setting.

If a wall is destructible, make the visual clues clear. If a cave entrance is hidden, conceal it in a fair and understandable way.

Do not allow the player to become trapped between rocks or fall through the world because a collision boundary is missing.

## 12. BUILDINGS WITH REAL CHARACTER

Inspect every major building and a representative sample of smaller structures.

Houses should have believable architectural structure even with simplified geometry.

Improve:

- Roof thickness.
- Roof shape.
- Timber beams.
- Foundations.
- Doorframes.
- Windows.
- Shutters.
- Chimneys.
- Porches.
- Steps.
- Wooden supports.
- Stonework.
- Signs.
- Interior layouts.
- Furniture placement.
- Exterior lighting.
- Decorative details.

Give different buildings distinct personalities.

A shop should not look identical to a cottage. A castle should not look like a giant house. A workshop should communicate its purpose. A modest home should feel different from a wealthy residence.

Use a consistent architectural language within each settlement while allowing individual buildings to have unique features.

Make roofs fit the walls. Make doors fit the frames. Make windows appear embedded in the structure. Ensure steps meet the ground.

Check the buildings from all sides.

If the player can enter a building, make the transition, interior, collision, and exit work correctly. If the building is only scenery, make sure it does not misleadingly resemble an accessible entrance unless that is intentional.

## 13. INTERIORS SHOULD BE AS CAREFULLY DESIGNED AS EXTERIORS

Do not spend all the visual-development effort on the outdoor world.

Inspect houses, shops, caves, castles, dungeons, and other interiors.

Avoid empty rooms with a single table in the middle unless emptiness is intentional.

Use sensible furniture placement, wall decorations, shelves, beds, rugs, windows, storage, lighting, and small objects.

Create variation in the way people inhabit different spaces.

A shop might contain merchandise, a counter, storage, and a sign. A bedroom might have a bed, a chest, and personal possessions. A workshop might contain tools and work surfaces.

Do not clutter every room. Preserve readable movement paths and make important objects visible.

Inspect interior lighting, door transitions, camera movement, and collision carefully.

---

# PART IV — CHRISTIAN WORLD-BUILDING AND MEANINGFUL DETAILS

## 14. ADD CHRISTIAN SYMBOLS NATURALLY THROUGHOUT NUMERIA

I am a Christian, and I would love for Numeria to include Christian details as part of its world.

You are explicitly permitted to add crosses and other suitable Christian imagery where they fit naturally.

Examples include:

- A wooden cross on an old gravestone.
- A stone cross in a quiet cemetery.
- A cross carved into a memorial.
- A small cross pendant worn by an NPC.
- A cross on the cover of a meaningful book.
- A cross hanging inside a family home.
- A cross incorporated into an appropriate building.
- A cross-shaped detail on a memorial monument.
- A cross inside a small chapel or place of remembrance.
- A cross carved into a wooden object.
- A modest cross beside a path leading to a cemetery.
- A small Christian symbol on a personal belonging.
- A cross displayed in a peaceful room.
- A cross that appears in the background of a historical scene.

These are examples, not mandatory placements.

**Do not put crosses on every gravestone. Do not put crosses on every book. Do not make every house look like a chapel.**

Variety is essential.

Some gravestones might have crosses. Others might have flowers, names, dates, carved patterns, or different memorial symbols.

Some books might have crosses. Others might have maps, geometric designs, mathematical symbols, historical illustrations, decorative borders, or plain covers.

Some homes might display a cross. Other homes might have different decorations or no religious decoration at all.

Think about the people who inhabit the world, their histories, and the purpose of each object.

A Christian detail should feel as though someone deliberately placed it there for a reason.

Do not randomly scatter dozens of identical crosses over the terrain.

## 15. MAKE THE CHRISTIAN DETAILS LOOK BEAUTIFUL

A Christian symbol should receive the same artistic attention as every other object.

For a gravestone cross, consider the material, shape, proportions, weathering, placement, shadows, and relationship to the inscription.

For a wooden cross, consider the grain, joints, edges, and age of the wood.

For a stone cross, consider the carved facets, erosion, moss, and lighting.

For a cross on a book, make sure the symbol follows the cover's perspective and does not float above the material.

For a pendant, make sure it sits naturally on the character and moves appropriately.

For a wall-mounted cross, make sure it appears attached to the wall.

Avoid distorted symbols, strange proportions, accidental intersections, floating objects, and designs that look like random geometric mistakes.

Use the low-poly art style consistently.

## 16. CHRISTIAN THEMES THROUGH STORY AND ENVIRONMENT

Explore ways to express meaningful themes through the world.

Potential themes include:

- Courage in the face of danger.
- Mercy toward someone who has done wrong.
- Forgiveness after a genuine conflict.
- Loyalty to family and friends.
- Honesty when lying would be easier.
- Hope during difficult circumstances.
- Sacrificial love.
- Remembering those who came before.
- Resisting temptation.
- Helping the vulnerable.
- Protecting innocent people.
- Choosing to do what is right when nobody is watching.

Use these ideas where they genuinely strengthen the story.

Do not turn every conversation into a sermon. Do not make every character repeat the same moral lesson. Show values through actions, decisions, consequences, relationships, and the world itself.

If you create fictional religious or historical writings, make them appropriate to the setting.

If you include actual Scripture, verify the wording and reference carefully. Never invent a verse and present it as Scripture.

## 17. BOOKS THAT FEEL LIKE REAL OBJECTS

Books should be varied and visually appealing.

Create differences in:

- Size.
- Thickness.
- Binding.
- Cover material.
- Color.
- Age.
- Wear.
- Decoration.
- Symbolism.
- Purpose.

Some books might have a cross on the cover. Others might have a map, a mathematical diagram, a floral design, a symbol belonging to a fictional guild, or no decoration.

Make books appropriate to their setting.

A shop might contain ledgers. A castle library might contain historical records. An explorer might carry a travel journal. A dungeon might contain a mysterious old volume.

If the player can read a book, make the interaction reliable and the text worth discovering.

Books can contain clues, history, stories, puzzle hints, maps, character background, and other meaningful information.

Do not make every book a long dialogue box. Some books might offer a single clue or a short, memorable passage.

## 18. GRAVESTONES, CEMETERIES, AND MEMORIALS

Give gravestones a range of shapes, materials, inscriptions, and histories.

Some can be plain and modest. Some can be old and weathered. Some might have flowers nearby. Some might have a cross. Some might have a carved name or an inscription.

Create cemeteries that feel quiet and thoughtfully designed rather than randomly scattered collections of identical props.

Use paths, grass, trees, small flowers, stone borders, and suitable lighting.

Do not make every cemetery gloomy. A memorial can also communicate peace, gratitude, remembrance, or hope.

If a gravestone refers to a character in the story, verify the details against the actual narrative. Do not accidentally memorialize a living character.

If an inscription is intended to be meaningful, make it legible and appropriate.

Use restraint. A small, carefully designed memorial can have more emotional impact than an enormous collection of decorative objects.

---

# PART V — CHARACTERS, ANIMATION, AND MOVEMENT

## 19. MAKE THE PLAYER CHARACTER LOOK DISTINCTIVE

Inspect the player character from every relevant angle.

I like charming anime-inspired fantasy characters with pointed ears where appropriate, distinctive hair, slightly angular faces, defined noses, appealing proportions, and subtle blush lines when they suit the character.

Avoid generic AI-looking faces, awkward facial markings, random freckles, unnatural mouth shapes, red rings around mouths, and identical faces reused across the cast.

Make the player recognizable at normal gameplay distance.

Pay attention to:

- Head shape.
- Eye placement.
- Hair silhouette.
- Ear shape.
- Nose proportions.
- Mouth position.
- Body proportions.
- Clothing.
- Boots.
- Gloves.
- Belts.
- Accessories.
- Sword attachment.
- Backpack placement.
- Silhouette during movement.
- Readability in different lighting.

Do not add detail that becomes visual noise at the actual camera distance.

Do not make the character bob constantly as though he is floating. Keep idle movement subtle and intentional.

## 20. MAKE NPCS LOOK LIKE DIFFERENT PEOPLE

Avoid making every NPC a clone.

Create recognizable differences in faces, hairstyles, clothing, body shape, age, posture, and accessories.

Use a cohesive art style, but do not rely on simply changing the color of the same model.

A shopkeeper, a guard, a child, an elderly villager, a traveler, a farmer, and a mysterious stranger should be distinguishable even before the player reads their names.

Improve facial readability without overcomplicating the models.

Make clothing fit the bodies and avoid clipping through arms, legs, or accessories.

Make sure every NPC looks good while standing, walking, turning, sitting, or performing their particular activity.

## 21. MOVEMENT MUST FEEL RESPONSIVE AND PHYSICAL

Movement is a core part of the game and deserves extensive testing.

Improve walking, running, acceleration, deceleration, turning, jumping, landing, strafing, side-jumping, backflipping, climbing, swimming, and interacting.

The character should not feel as though he is sliding over ice unless that is an intentional mechanic.

The animation must correspond to actual movement speed.

If the player moves quickly, the run animation should look fast. If he stops, the animation should transition naturally. If he lands, the body should react appropriately.

Use appropriate movement effects, such as dust on a dry surface, splashes near water, or a landing sound after a significant fall.

Do not add effects everywhere. Use them when they help the player understand an action.

Test movement near corners, stairs, ledges, trees, rocks, doors, fences, bridges, and other obstacles.

Make sure collision boundaries match the visible world closely enough to feel fair.

## 22. CAMERA QUALITY

Inspect the camera during ordinary gameplay, combat, climbing, jumping, entering buildings, and interacting with objects.

Look for:

- Excessive camera shaking.
- Sudden snapping.
- Unnecessary zoom changes.
- Poor framing.
- The character becoming obscured by walls.
- The camera clipping through terrain.
- The camera pointing at the sky unexpectedly.
- Difficulty seeing nearby objects.
- Disorienting changes during movement.
- Poor visibility in tight spaces.

Make the camera help the player understand the environment.

If a lock-on system exists, ensure it targets the intended enemy and communicates targeting clearly.

A green lock-on arrow should remain readable without blocking the target or overwhelming the screen.

## 23. SWORD COMBAT

Make sword combat responsive and satisfying.

Inspect animation timing, hit detection, cooldowns, attack direction, enemy reactions, and sound effects.

The visible sword should line up with the actual attack.

An attack should not hit enemies who are nowhere near the blade. Enemies should not ignore an attack that clearly connects.

Add suitable sounds for sword swings and impacts. Different materials should produce different feedback.

Make enemies react appropriately when struck.

Ensure repeated attacks do not break animations, lock the character in place, or cause damage to be registered every frame unintentionally.

If the game supports targeting, strafing, backflips, or side-jumps, make sure these systems work together rather than interfering with each other.

---

# PART VI — OBJECT INTERACTIONS AND ZELDA-LIKE GAMEPLAY

## 24. TREASURE CHESTS

Make chests feel exciting to discover.

Give them appealing shapes, recognizable lids, appropriate materials, hinges or other construction details, and distinct appearances.

A wooden chest should look different from a stone or ornate chest.

When opened, the chest should animate properly, play a satisfying sound, and reward the player appropriately.

If a special discovery triggers a light effect, sparkle, item presentation, or musical cue, keep it tasteful and consistent.

Make sure the lid opens around the correct hinge, does not pass through nearby objects, and does not rotate in an obviously incorrect direction.

Do not let the player repeatedly collect the same one-time reward unless that is an intentional mechanic.

Ensure that chests cannot be opened through walls or from unreasonable distances.

## 25. LADDERS AND CLIMBING

Ladders should look properly attached to the surfaces they connect.

The character should align with the ladder, enter the climbing state, climb at a consistent speed, and exit safely at the top or bottom.

Prevent the character from floating away from the ladder or continuing to climb after reaching its end.

Check transitions between climbing and standing, jumping, or falling.

Vines and climbable surfaces should behave similarly where appropriate, while retaining their own visual identity.

Do not let the player climb invisible surfaces or become stuck at a corner.

## 26. BOMBS, CRACKED ROCKS, AND SECRET PASSAGES

If bombs or destructible obstacles are part of the game, make their purpose clear.

Cracked rocks and walls should provide readable clues that they can be destroyed.

Explosions should have appropriate sound, animation, timing, and effects.

Do not let the blast damage objects through arbitrary distances or destroy unrelated scenery unless the design calls for it.

After a wall is destroyed, ensure the opening is traversable and reveals something worthwhile.

Possible rewards include a small room, treasure, a shortcut, a puzzle, a collectible, or an interesting piece of world history.

Use reusable systems so that new destructible objects can be added without writing an entirely separate implementation for every obstacle.

## 27. PUSHABLE BLOCKS AND WEIGHTY OBJECTS

Create or improve block-pushing mechanics.

When the player approaches a movable block and holds the appropriate action, the character should align with it and begin pushing.

I want the movement to feel weighty.

The character strains forward. The block scoots a little. There is a brief pause. It scoots again as the player continues pushing.

Add suitable scraping sounds and subtle dust effects where appropriate.

The movement should be responsive enough to remain fun.

Different blocks can have different weights or movement rules if that creates meaningful puzzles.

Use blocks to open gates, activate switches, redirect water, reach ledges, create bridges, or reveal secret areas.

Make sure the puzzle cannot be permanently ruined by pushing a block into an unreachable position unless resetting the puzzle is possible.

## 28. SWITCHES, LEVERS, DOORS, AND MECHANISMS

Make switches visually recognizable and satisfying to activate.

A lever should move. A button should depress. A gate should open. A lock should respond. A mechanism should communicate that the player's action had an effect.

Use suitable sounds, animations, lighting, and visual changes.

Avoid invisible triggers that activate for no understandable reason.

Make it clear when the player is too far away to interact.

If a mechanism opens a distant door, give the player enough feedback to understand what happened.

Consider mechanisms that connect multiple rooms or areas, creating a satisfying sense of cause and effect.

## 29. GRASS CUTTING, COLLECTIBLES, AND ITEM FEEDBACK

Make collectible items easy to recognize and satisfying to obtain.

When the player collects an item, provide clear feedback without overwhelming the screen.

Use appropriate sounds, animations, and UI updates.

If items have different rarity or importance, make their presentation appropriately distinct.

Ensure collectible placement makes sense in the environment.

If cutting grass can reveal items, avoid making the grass behave like an unlimited source of arbitrary treasure unless that is intentional.

Make the player's inventory update correctly and prevent duplicate or contradictory item states.

---

# PART VII — PUZZLES, DUNGEONS, AND DISCOVERY

## 30. MAKE PUZZLES LOGICAL, FAIR, AND REWARDING

Create puzzles that encourage observation and experimentation.

Use environmental clues, visual patterns, switches, blocks, doors, water, light, elevation, sound, and other appropriate mechanics.

A puzzle should make sense once the player notices the relevant clues.

Do not require pixel-perfect movements when the controls cannot support them reliably.

Do not make the solution depend on an invisible rule that has never been communicated.

Make puzzle mechanisms respond clearly to successful actions.

When a player solves a puzzle, reward the achievement with a meaningful change: a gate opens, a passage appears, a light turns on, a chest becomes accessible, or a previously inaccessible route becomes available.

Test the puzzle from a fresh start to make sure it can actually be completed.

## 31. DUNGEONS NEED DISTINCT PERSONALITIES

Give every major dungeon its own identity.

Different dungeons can use different architectural styles, lighting, materials, enemy behaviors, hazards, and puzzle mechanics.

A water dungeon should not feel identical to a fire dungeon with blue textures.

A haunted building should feel different from an ancient stone temple.

A forest dungeon might use roots, vines, wood, moss, and filtered light. An underground ruin might use stone, dust, echoes, and carefully placed light sources.

Design room layouts that encourage exploration without becoming confusing.

Use landmarks and changes in architecture to help players understand where they are.

Make shortcuts and interconnected rooms useful.

## 32. SECRETS THAT REWARD CURIOSITY

I want exploration to feel exciting.

Look for places where a player might reasonably wonder, "What's over there?"

Then consider whether that curiosity could lead to something worthwhile.

Examples include:

- A chest behind a waterfall.
- A small cave beneath a hillside.
- A treasure above a climbable ledge.
- A secret room behind a cracked wall.
- A path hidden behind vegetation.
- A small reward for exploring the edge of a meadow.
- A collectible on a rooftop.
- An old book containing a useful clue.
- A hidden shortcut between two familiar areas.
- A memorial that reveals part of the world's history.
- A mysterious object with a later purpose.
- A place that becomes accessible after learning a new ability.

Do not put a secret behind every object. Discoveries should feel special.

Give rewards appropriate value. Not every secret needs a powerful item; sometimes a beautiful view, a funny moment, a rare collectible, or a meaningful story detail is enough.

## 33. MAKE THE WORLD TELL STORIES WITHOUT CONSTANT DIALOGUE

Environmental storytelling can make Numeria feel much larger than its dialogue alone.

A broken cart near a road, a closed shop, an old memorial, an abandoned campsite, a damaged bridge, a book left open on a desk, or a set of footprints near a cave can all suggest a story.

Use these details intentionally.

Do not scatter unrelated props everywhere. Make sure the objects, their locations, and the implied story agree with one another.

When possible, connect environmental clues to actual characters, events, quests, or locations.

A player should sometimes be able to understand something interesting simply by looking carefully.

---

# PART VIII — AUDIO, MUSIC, AND ATMOSPHERE

## 34. AUDIT EVERY SOUND IN THE GAME

Go through the game and identify actions that currently happen without sufficient audio feedback.

Consider:

- Footsteps.
- Sword swings.
- Sword impacts.
- Grass cutting.
- Collecting items.
- Opening chests.
- Closing chests.
- Opening doors.
- Closing doors.
- Climbing.
- Jumping.
- Landing.
- Falling.
- Swimming.
- Entering water.
- Exiting water.
- Pushing blocks.
- Pulling objects.
- Activating switches.
- Turning levers.
- Unlocking doors.
- Opening gates.
- Entering a new area.
- Completing puzzles.
- Taking damage.
- Defeating enemies.
- Enemy attacks.
- Horse movement.
- Animal sounds.
- Water fountains.
- Wind.
- Trees moving in the breeze.
- Dungeon mechanisms.
- Magical events.
- Important discoveries.
- Menu interactions.
- Inventory interactions.
- Quest completion.

This is not a demand to add a sound to every single event. It is a requirement to examine every important event and decide whether sound would improve the experience.

## 35. MAKE SOUNDS FIT THE MATERIAL

A sword hitting grass should not sound like a sword striking stone.

A wooden chest should not sound identical to a heavy stone mechanism.

Footsteps on grass, dirt, stone, wood, and shallow water should have appropriate differences where practical.

A heavy block sliding across stone should sound different from a small wooden box moving across a floor.

A door should sound appropriate to its construction and weight.

Keep effects short and clear. Avoid unpleasant clipping, excessive volume, repetitive noises, or overlapping audio that makes the game annoying.

Use original or appropriately licensed sound assets.

Do not copy entire copyrighted soundtracks or sound recordings from other games.

## 36. MUSIC SHOULD DEFINE PLACES AND MOMENTS

If the game already has music, inspect its implementation and improve transitions, volume, repetition, and suitability.

Different locations should have distinct moods.

Examples include:

- Peaceful village music.
- A gentle meadow theme.
- Mysterious forest ambience.
- A tense dungeon atmosphere.
- An eerie haunted-house soundscape.
- A dramatic boss encounter.
- A quiet moment of remembrance.
- A triumphant discovery.
- A hopeful ending.

These are suggestions, not mandatory tracks.

Use original or properly licensed music.

Avoid abrupt transitions, multiple music tracks playing simultaneously by accident, music that continues after leaving its intended area, or ambience that becomes excessively repetitive.

If musical instruments are playable, make them feel like real gameplay mechanics rather than decorative buttons.

## 37. AMBIENT AUDIO

Add suitable background sounds where they improve immersion.

A forest might have gentle wind and occasional bird calls. A fountain might produce soft running water. A cave might have subtle echoes or dripping water. A village might contain distant activity.

Use restraint.

Silence can also be useful, especially in mysterious places or emotionally important scenes.

Make ambient audio respond sensibly to location and transitions. Avoid playing outdoor birds inside every dungeon or letting a waterfall sound continue after the player leaves the area.

---

# PART IX — ANIMALS, HORSES, AND LIVING ENVIRONMENTS

## 38. THE HORSE MUST FEEL LIKE A REAL COMPANION

Inspect the horse model, animations, controls, collision, mounting, dismounting, and riding mechanics.

The horse should have a recognizable silhouette and convincing proportions within the game's art style.

Make sure the rider sits correctly. The legs, hands, saddle, and body should align naturally.

Improve movement transitions between standing, walking, trotting, running, turning, and stopping where those states exist.

Add appropriate hoof sounds and occasional horse vocalizations.

If the six-carrot system is part of the existing design, ensure the UI accurately reflects the horse's available stamina or boosts.

Keep riding responsive and avoid allowing the horse to become stuck on small objects or pass through obstacles.

The horse should be useful in appropriate outdoor areas without breaking the game in interiors and dungeons.

## 39. ANIMALS SHOULD REACT TO THE WORLD

Make animals more than stationary scenery.

Sheep can graze, wander, and occasionally look around.

Chickens can peck, wander, startle, run, and flap their wings.

Animals should not all perform the same animation at precisely the same time.

Create small variations in behavior while maintaining good performance.

Use sensible collision boundaries and prevent animals from becoming permanently trapped in fences, walls, or narrow spaces.

Add suitable sound effects without creating constant noise.

## 40. ENVIRONMENTAL LIFE

Look for subtle ways to make the world feel alive.

Grass might sway gently. Leaves might move in a breeze. Water might ripple. Lanterns might flicker slightly. A loose sign might move gently. A few particles might drift through a shaft of sunlight.

Use these details where they support the scene.

Do not animate everything. A world where every object moves constantly can look artificial.

Avoid unnecessary continuous calculations, especially for objects outside the player's view.

---

# PART X — QUESTS, CHARACTERS, AND THE STORY

## 41. MAKE CHARACTERS MATTER

Inspect existing characters and their roles in the story.

Make sure each important character has a recognizable identity and a reason to exist.

Improve dialogue, behavior, visual design, and interactions where needed.

Avoid filling the world with generic NPCs who repeat the same phrases and offer nothing interesting.

Characters can reveal information, offer quests, react to events, provide clues, share history, or create emotional connections.

Do not force every character to do all of these things.

## 42. QUESTS SHOULD FEEL NATURAL

A quest should have a clear purpose, understandable objectives, and a meaningful result.

Avoid making the player wander aimlessly because the game never explained what to do.

Use dialogue, environmental clues, signs, maps, and visual landmarks to communicate goals.

Make quest progress persist correctly if the game supports saving.

If a quest requires several steps, ensure the player can determine which step comes next.

Test quest transitions carefully. Make sure an NPC does not repeat the wrong dialogue after completion or become impossible to interact with.

## 43. MAKE IMPORTANT MOMENTS MEMORABLE

When a significant story event happens, use animation, sound, camera framing, dialogue, and environmental changes appropriately.

Do not turn every minor event into a cinematic.

A major discovery should feel different from opening an ordinary container.

A meaningful sacrifice should have emotional weight.

A victory should feel earned.

A quiet moment can be powerful without excessive effects or long speeches.

Use the story's existing tone as your guide.

---

# PART XI — INVENTORY, CONTROLS, AND USER EXPERIENCE

## 44. A CLEAN, USEFUL INTERFACE

Keep the interface readable and unobtrusive.

The player should spend most of the time looking at the world rather than a screen full of buttons.

Inspect:

- Health indicators.
- Inventory slots.
- Action prompts.
- Dialogue windows.
- Maps.
- Quest indicators.
- Item collection feedback.
- Horse indicators.
- Menus.
- Settings.
- Pause screens.
- Loading transitions.
- Notifications.

Use consistent spacing, typography, iconography, and visual styling.

Avoid tiny text, overlapping elements, inconsistent alignment, and UI components that obscure important gameplay.

## 45. IPAD USABILITY

Numeria must be practical to play on an iPad if that remains a target platform.

Test touch controls at realistic screen dimensions.

Ensure buttons are large enough to press comfortably, but do not allow the controls to cover the entire game.

Use clear action prompts and predictable control placement.

Make sure movement and action inputs do not interfere with one another.

Avoid requiring impossible combinations of tiny touch targets.

Test the interface in different orientations if the game supports them.

Check UI scaling and make sure text remains readable.

## 46. INVENTORY AND ITEM MANAGEMENT

If an inventory exists, ensure it works consistently.

Items should have recognizable icons or visual representations.

Selection should be clear. Equipping an item should provide appropriate feedback. Using an item should produce the intended effect.

Avoid duplicate entries, inconsistent item counts, disappearing items, or states that fail to update.

Make the interface visually consistent with the rest of Numeria.

If new items are introduced, make sure they have actual gameplay purposes rather than existing only as decorative icons.

---

# PART XII — PERFORMANCE, STABILITY, AND ENGINEERING

## 47. KEEP THE GAME PLAYABLE

Visual improvements are worthless if they make the game run badly.

Inspect performance in scenes with many trees, flowers, NPCs, animals, and other objects.

Look for:

- Excessive draw calls.
- Unnecessary geometry.
- Repeated resource loading.
- Expensive per-frame calculations.
- Unnecessary React or scene updates.
- Memory leaks.
- Repeatedly created materials.
- Large numbers of separate objects where instancing would help.
- Unnecessary physics calculations.
- Audio sources that are never cleaned up.
- Event listeners that accumulate.
- Objects that remain active after leaving an area.
- Unnecessary work performed on distant scenery.

Use efficient approaches where appropriate.

Do not reduce quality indiscriminately. Find optimizations that preserve the art direction and gameplay.

Test performance after adding substantial environmental detail.

## 48. PREVENT REGRESSIONS

Before making major changes, understand the existing implementation.

Preserve working features unless there is a clear reason to replace them.

Do not delete important systems to simplify a problem.

Do not overwrite functioning assets with placeholders.

Do not create a second competing movement or interaction system when the original can be repaired.

Make changes incrementally when practical.

If the project uses version control, inspect the current state and preserve unrelated work. Do not destructively reset or overwrite existing user changes.

After changing a core system, test the systems that depend on it.

## 49. VERIFY THE ACTUAL RESULT

Use the strongest available verification tools.

Run the development server. Check compilation. Inspect the browser console. Play through the affected interactions. Review visual output.

If automated tests are available, run them.

If no tests exist for a critical mechanic and a small test can be created safely, consider adding one.

Do not claim a feature is tested unless you actually performed the test.

If a browser or execution environment prevents a test, explain the limitation and perform other useful checks.

---

# PART XIII — HUNDREDS OF NEW IMPROVEMENT OPPORTUNITIES

## 50. KEEP FINDING THINGS I HAVE NOT THOUGHT OF

The previous sections are not the end of the task.

I want you to discover your own ideas by studying the game.

Look for improvements in categories such as:

### Visual polish
- Better silhouettes.
- More convincing object proportions.
- Improved material separation.
- Better transitions between terrain types.
- More attractive distant scenery.
- Better landmark placement.
- Less repetitive props.
- Better interior composition.
- More coherent lighting.
- Improved shadow placement.
- Better color balance.
- More natural object placement.

### Movement
- Smoother turning.
- Better landing transitions.
- More reliable jumping.
- Better ladder alignment.
- More responsive strafing.
- Better acceleration.
- Fewer collision snags.
- More consistent camera behavior.
- Improved interaction alignment.

### Sound
- Better attack timing.
- More varied footsteps.
- Appropriate object sounds.
- Better area transitions.
- Less repetitive ambience.
- Better music volume.
- More satisfying item collection.
- Fewer accidental overlapping sounds.

### Exploration
- Better hidden paths.
- More interesting landmarks.
- More rewarding side areas.
- Better sign placement.
- More meaningful collectibles.
- More useful shortcuts.
- Better environmental clues.
- More interesting cave entrances.

### NPCs
- More distinctive faces.
- Better clothing.
- More natural idle behavior.
- Improved turning.
- Better dialogue presentation.
- More believable interactions.
- Appropriate reactions to world events.

### Game mechanics
- Better switch feedback.
- More reliable chest interactions.
- More coherent block puzzles.
- Improved item use.
- Better enemy navigation.
- Better puzzle reset behavior.
- Fewer progression blockers.
- More useful environmental interactions.

### Technical quality
- Better resource management.
- Fewer console errors.
- Improved loading.
- More reliable state transitions.
- Better handling of repeated inputs.
- Better performance in crowded scenes.
- Cleaner separation between systems.
- More effective testing.

These examples are only the beginning.

**Find your own categories. Find your own problems. Find your own solutions.**

Every time you finish one improvement, look at the game again and ask what you failed to notice the first time.

Do not artificially stop at ten ideas, twenty ideas, or fifty ideas.

The goal is not to manufacture a giant list of tasks. The goal is to make the actual game progressively better through useful implementation.

## 51. RUN A VISUAL DEFECT HUNT

Inspect the game from a player's perspective.

Move the character through every accessible area and look for defects.

Turn the camera slowly.

Look up.

Look down.

Look behind buildings.

Inspect doors and windows.

Look at the ground around trees.

Examine the transition between grass and stone.

Check the edges of bridges.

Inspect the interior of buildings.

Look at characters while they move.

Observe the horse while mounting and dismounting.

Check how objects look when illuminated from different directions.

Look at distant landmarks.

Inspect the world while running and jumping.

Watch the game during transitions between areas.

Look for objects that only become obviously broken when the camera moves.

Create a list of the defects you discover and fix them in priority order.

Repeat this process after major changes.

## 52. RUN A GAMEPLAY DEFECT HUNT

Test whether the game behaves correctly when the player does unexpected things.

Try interacting repeatedly.

Try moving away halfway through an interaction.

Try jumping near a ladder.

Try attacking while moving.

Try approaching a chest from different directions.

Try pressing the action button when there is no valid target.

Try interacting with a door from too far away.

Try entering water from different heights.

Try moving around a pushable block.

Try leaving a conversation if the system allows it.

Try repeating an action after it has already succeeded.

Try approaching NPCs from different angles.

Try mounting the horse in different positions.

Try using the same mechanic in multiple locations.

Look for state errors, stuck animations, broken prompts, incorrect collision, and actions that can accidentally happen more than once.

Fix the underlying systems instead of creating fragile special cases whenever possible.

## 53. RUN A COHESION AUDIT

Ask whether the entire game looks and feels like one game.

Do the character models match the environment?

Do the materials have a consistent style?

Do the UI and icons fit the world?

Do sound effects feel as though they belong to the same adventure?

Do new mechanics use familiar control conventions?

Do Christian details fit naturally with the architecture and world history?

Do books, signs, and memorials look as though they were created by people living in the setting?

Does each location have a distinct identity while still belonging to Numeria?

If the answer is no, identify the biggest inconsistencies and correct them.

---

# PART XIV — SAFE, THOUGHTFUL, HIGH-QUALITY AUTONOMOUS WORK

## 54. USE CREATIVE FREEDOM RESPONSIBLY

You have permission to make reasonable design decisions without asking me about every detail.

You may add appropriate environmental props, polish existing models, improve sound, refine animation, fix visual defects, improve controls, create small secrets, and develop mechanics that fit the game.

However, preserve the identity of the project.

Do not replace the story with an unrelated one.

Do not add huge systems merely because they sound impressive.

Do not make irreversible changes without understanding their consequences.

Do not introduce external dependencies unless they are genuinely useful and compatible with the project.

Do not use unlicensed assets.

Do not create fake progress reports.

Do not pretend to have access to files or tools you cannot access.

Do not say that a feature works unless you have a reasonable basis for that statement.

If you discover a problem in an area that is already good, avoid damaging the good parts while making the correction.

## 55. DO NOT CONFUSE MORE CONTENT WITH MORE QUALITY

Adding a thousand random objects will not automatically improve Numeria.

Adding dozens of half-finished mechanics will not make it feel complete.

Adding crosses everywhere will not make Christian world-building more meaningful.

Adding elaborate lighting will not help if the player can no longer see the path.

Adding realistic textures will not improve a deliberately stylized game if the art styles clash.

Always consider whether a change actually improves the experience.

A single well-designed village, memorable character, satisfying puzzle, or beautiful hidden area can contribute more than dozens of generic additions.

Aim for quality, coherence, and meaningful detail.

---

# PART XV — AN EXPANSION OF THE WORLD'S SMALL DETAILS

## 56. PROPS THAT MAKE PLACES BELIEVABLE

Examine opportunities for useful environmental objects.

Examples include:

- Benches.
- Lanterns.
- Wooden signs.
- Barrels.
- Crates.
- Carts.
- Buckets.
- Flower pots.
- Baskets.
- Bookshelves.
- Tools.
- Decorative shields.
- Old weapons.
- Cooking equipment.
- Rugs.
- Curtains.
- Storage boxes.
- Fences.
- Gates.
- Mailboxes or equivalent fantasy-world objects.
- Water troughs.
- Hay bales.
- Market stalls.
- Small bridges.
- Memorial stones.
- Wooden railings.
- Wall decorations.
- Hanging plants.
- Weathered statues.

Use props to communicate the purpose of a location.

A farmer's home might have tools and storage. A shop might have displays and signage. A guard post might have a bench and equipment. A library might have shelves and reading spaces.

Do not use every prop everywhere.

Make sure props sit properly on surfaces and do not block necessary movement.

## 57. SMALL ANIMATIONS THAT MAKE A BIG DIFFERENCE

Look for objects that would benefit from subtle animation.

A door might swing on hinges.

A chest might open with a deliberate motion.

A lever might move when activated.

A lantern flame might flicker.

A hanging sign might sway gently.

Water might ripple.

A flag might move in the wind.

A chicken might flap its wings.

A sheep might lower its head to graze.

A flower might move slightly in a breeze.

A block might scrape forward in distinct pushes.

These are examples of appropriate opportunities, not a demand to animate everything.

Prioritize animations that communicate state changes or make the world feel alive.

Keep animations efficient and ensure they do not interfere with collision or gameplay.

## 58. LANDMARKS AND NAVIGATION

Help players understand where they are.

A memorable castle silhouette, unusual tree, distinctive tower, fountain, mountain, bridge, or other landmark can help orient the player.

Avoid making every location look alike.

Use paths, architecture, lighting, and terrain to guide the player naturally.

Do not make every objective glow or display an enormous arrow. Visual guidance can often be achieved through good composition and landmark placement.

If the game has a map, make sure it corresponds to the actual world.

If the game does not need a map in a particular area, do not add unnecessary UI just to make the system more complex.

## 59. MAKE DISCOVERIES FEEL DIFFERENT

Different discoveries should have different levels of significance.

Finding a small collectible should feel pleasant.

Finding a rare item should feel more exciting.

Discovering a hidden room should feel rewarding.

Entering a major new area should feel memorable.

Solving a difficult puzzle should feel earned.

Defeating a boss should feel important.

Use appropriate combinations of animation, sound, lighting, dialogue, and reward.

Do not use the same enormous effect for every event.

Make sure important feedback does not become annoying after repeated exposure.

---

# PART XVI — IMPLEMENTATION DISCIPLINE

## 60. WORK DIRECTLY WITH THE REAL PROJECT

Inspect the existing repository and its development workflow.

Understand the framework, rendering engine, asset structure, input handling, scene architecture, and existing build commands.

Do not assume a file path or function name without checking.

Do not write code that refers to nonexistent assets or APIs.

Do not create disconnected files that are never loaded by the game.

Do not add an impressive-looking mechanic that cannot be reached during gameplay.

Do not replace the real game with a standalone demonstration.

Every improvement should be integrated into the actual Numeria project.

## 61. MAKE CHANGES IN TESTABLE INCREMENTS

Work in meaningful increments.

After improving a core system, run the game and test it before layering many more changes on top.

After creating a new asset, inspect it in its real environment.

After adding audio, verify when it plays and when it stops.

After changing collision, test movement around the affected objects.

After changing UI, test the actual input flow.

After adding a new puzzle, play through it.

This approach makes defects easier to locate and reduces the risk of breaking the entire project.

## 62. FIX ROOT CAUSES

If the player falls through a floor, investigate the collision system and geometry rather than adding an arbitrary invisible platform over every affected area.

If NPCs slide, investigate the relationship between animation and movement.

If sounds overlap, inspect audio triggering and cleanup.

If objects float, inspect placement and terrain alignment.

If a puzzle breaks, inspect its state transitions and reset logic.

If the camera clips through walls, examine its collision and framing behavior.

Fix the underlying problem wherever practical.

---

# PART XVII — THE FINAL AUTONOMOUS CHALLENGE

## 63. DO NOT STOP AT THE FIRST SUCCESSFUL BUILD

A successful build is only the beginning.

A game can compile and still look terrible.

A character can move and still feel wrong.

A village can load and still feel empty.

A chest can open and still be unsatisfying.

A puzzle can be technically solvable and still be confusing.

A soundtrack can play and still clash with the scene.

A cross can appear in a room and still look like it was pasted there without thought.

A tree can render correctly and still look like an ugly collection of shapes.

Do not settle for merely functional if a reasonable improvement would make the result substantially better.

Continue inspecting and polishing.

## 64. KEEP WORKING UNTIL YOU REACH A REAL LIMIT

Use your available time and tools as effectively as possible.

Do not end the task merely because you have written a report or completed the examples above.

If you finish one area, move to the next.

If you fix one mechanic, test the surrounding mechanics.

If you improve the graphics, inspect the animations and audio.

If you improve the audio, examine whether the associated actions look satisfying.

If you complete a visual audit, run a gameplay audit.

If you discover additional issues, add them to the backlog and continue.

If you have enough time to complete a meaningful improvement, implement it rather than simply describing it.

Continue until the available execution environment genuinely prevents further useful work or the current work session ends.

Never claim that you can run indefinitely or continue after the environment has actually stopped. Work as long and as effectively as your tools genuinely permit.

## 65. WHEN YOU REPORT PROGRESS

At a genuine stopping point, report:

- Which actual project files you changed.
- Which visual improvements you implemented.
- Which mechanics you repaired or added.
- Which audio changes you made.
- Which Christian world-building details you added, if any.
- Which bugs you discovered and fixed.
- Which tests you actually ran.
- What remains incomplete.
- What you could not verify.
- Which next improvements you discovered.

Be specific.

Distinguish implemented features from suggestions.

Do not report a feature as complete if it is only partially implemented.

Do not let the report replace further work when additional execution is available.

---

# THE FINAL STANDARD: MAKE NUMERIA FEEL HANDCRAFTED, ALIVE, AND WORTH EXPLORING

I want Numeria to become a game in which the player can walk into a village and notice the beautiful architecture, hear the fountain, see the sheep grazing, discover a small path behind a house, find a memorial with a thoughtfully designed cross, enter an old building, find a book with an interesting cover, and discover something unexpected.

I want the sword to feel satisfying.

I want the horse to feel like a companion.

I want the forests to have depth.

I want the buildings to feel real within the game's stylized world.

I want the characters to look distinct.

I want the music to create atmosphere.

I want the puzzles to reward thought.

I want the secrets to reward curiosity.

I want the controls to feel good.

I want the world to reflect Christian details naturally and respectfully without making every object religious.

I want every major area to have its own identity.

I want every mechanic to feel integrated into the game.

I want the smallest details to receive attention when they matter.

And I want you to find improvements that I have never thought of.

**Do not merely ask what I want you to fix. Look at the game and determine what needs fixing.**

**Do not merely add more things. Make the things that already exist better.**

**Do not merely make the game work. Make it feel good to play.**

**Do not merely make the world look pretty in screenshots. Make it look good while moving through it.**

**Do not merely put Christian symbols into the world. Make them look like meaningful parts of the world.**

**Do not stop at my imagination. Use your own.**

Start by inspecting the actual Numeria project, then begin implementing improvements immediately. Continue the inspect–implement–test–fix cycle for as long as your available tools and execution environment permit. Your mission is to make the real game substantially better, not simply to describe a future version of it.

THE NEXT IMPROVEMENT SHOULD ALWAYS BE SOMETHING YOU ARE ACTIVELY LOOKING FOR YOURSELF.