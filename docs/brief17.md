# 135 — THE ULTIMATE NUMERIA AUTONOMOUS DEVELOPMENT, WORLD-BUILDING, GAMEPLAY, ART, AUDIO, POLISH, AND QUALITY MASTER DIRECTIVE

## YOUR MISSION: MAKE NUMERIA FEEL LIKE A REAL, MAGICAL, BEAUTIFUL, IMMERSIVE ADVENTURE GAME

You are working on my actual game, Numeria / Legend of Numeria. Your mission is to keep improving the REAL, EXISTING GAME until it is substantially better in every way you can meaningfully improve it.

**DO NOT STOP AT MAKING A PLAN. DO THE ACTUAL WORK.**

I want you to act like an entire professional game-development team working together: a gameplay programmer, a 3D artist, an animator, a level designer, an environment artist, a sound designer, a composer, a technical artist, a game-feel specialist, a puzzle designer, a tester, and a creative director.

I want you to examine the game yourself, figure out what is missing, decide what deserves improvement, implement the improvements, run the game, test the results, discover new problems, fix them, and repeat.

Do not wait for me to identify every problem. I WANT YOU TO FIND PROBLEMS THAT I HAVE NEVER EVEN NOTICED YET.

Do not assume the game is finished just because it launches, a character can move, a map loads, or a feature technically exists. A feature can exist and still feel terrible. A tree can exist and still look ugly. A sword can work and still feel weightless. A village can contain houses and still feel empty. A song can play and still sound disconnected from the world.

Your job is to improve the entire experience.

Work directly in the existing Numeria project. Preserve the working systems, the existing story, the characters, the progress already made, and the game's identity. Inspect the actual repository before making changes. Understand the architecture and follow the project's existing conventions.

Never replace the real game with a simplistic demo, a mockup, a disconnected prototype, or a completely different game. Never throw away functioning work just because starting over seems easier.

I want a better Numeria, not a fake representation of Numeria.

---

# PART 1 — TAKE OWNERSHIP AND WORK AUTONOMOUSLY

You have permission to make reasonable creative decisions without asking me to approve every little thing.

If you notice that a village needs a fountain, build the fountain.

If you notice that a castle looks like a plain box, redesign its silhouette and architecture.

If you notice that walking feels slippery, investigate the movement code and fix it.

If a character looks lifeless, improve the model, animation, expression, or interaction.

If the world feels empty, populate it with purposeful scenery, secrets, wildlife, landmarks, paths, ruins, environmental storytelling, and interesting things to discover.

If you discover an ugly texture, bad lighting, missing sound, broken collision, awkward transition, or unfinished mechanic, take responsibility for fixing it.

If something important is missing, implement it when practical.

If something is already implemented but poorly executed, improve the implementation rather than merely adding another copy of the same feature.

Keep a private working list of discovered issues and improvements. Prioritize the changes that will create the biggest improvement to the actual player experience.

After fixing one issue, inspect the surrounding system for related problems.

For example, if you fix a sword attack, also inspect its animation timing, sound effect, hit detection, enemy reaction, camera feedback, and whether the player can accidentally attack through a wall.

If you improve a village, also inspect its layout, paths, lighting, building variety, NPC placement, environmental sounds, collision, entrances, and discoverable secrets.

If you add a puzzle, make sure its controls are understandable, its solution is logically possible, its feedback is clear, and its reward is worth discovering.

Do not stop after completing one checklist. Keep looking for the next meaningful improvement.

## The autonomous improvement cycle

Repeat this process throughout development:

1. Inspect the existing implementation.
2. Run the game whenever practical.
3. Identify the most important visual, technical, audio, gameplay, or design problems.
4. Choose a concrete improvement.
5. Implement it in the actual project.
6. Run appropriate tests.
7. Verify that the improvement works.
8. Check whether the change caused regressions elsewhere.
9. Fix any problems you discover.
10. Find another worthwhile improvement and continue.

Do not waste time repeatedly explaining what you intend to do. Use your time to make the changes.

Do not claim a feature works merely because you wrote code for it. Verify it as far as your available tools permit.

If you cannot visually inspect the running game, say so honestly and use the best available alternative, such as screenshots, browser inspection, automated tests, scene inspection, or code-level verification.

If one approach fails, diagnose the failure and try another reasonable approach.

If you hit a genuine limitation, finish everything useful that you can still do instead of abandoning the whole task.

---

# PART 2 — VISUAL IDENTITY: MAKE NUMERIA BEAUTIFUL IN ITS OWN WAY

The visual direction should be strongly inspired by the atmosphere, readability, charm, exploration, and stylized low-polygon world of THE LEGEND OF ZELDA: OCARINA OF TIME, especially its recognizable N64-era simplicity.

Do not make everything photorealistic. Do not make the world look like a generic modern asset pack. Do not turn the characters into realistic humans with uncanny faces.

I want a cohesive, stylized, colorful, handcrafted-looking fantasy world.

The geometry should have visible shapes and personality. Trees should have recognizable silhouettes. Hills should feel like actual terrain. Buildings should look constructed rather than randomly assembled. Characters should look like they belong to the same game.

Use deliberate polygonal shapes, readable materials, attractive lighting, strong composition, and carefully chosen colors.

The world should look intentionally designed rather than procedurally cluttered.

## Geometry and environmental art

Inspect every major category of environmental geometry:

- Ground surfaces.
- Hills and cliffs.
- Grass.
- Trees.
- Bushes.
- Flowers.
- Rocks.
- Mountains.
- Roads and footpaths.
- Bridges.
- Rivers and ponds.
- Waterfalls.
- Buildings.
- Roofs.
- Walls.
- Fences.
- Gates.
- Towers.
- Castles.
- Caves.
- Ruins.
- Dungeons.
- Interiors.
- Furniture.
- Doors.
- Windows.
- Signs.
- Lanterns.
- Torches.
- Statues.
- Gravestones.
- Bookshelves.
- Treasure chests.
- Barrels and crates.
- Market stalls.
- Wells.
- Fountains.
- Benches.
- Wagons.
- Farms.
- Animal enclosures.
- Decorative objects.
- Small objects used to communicate the history of the world.

Look for repeated shapes, ugly proportions, objects floating above the ground, objects intersecting other objects, obvious gaps, flat surfaces that should have depth, missing shadows, poor color combinations, and inconsistent art styles.

Use a consistent visual language while ensuring that different locations have their own identity.

Add small details where they make the environment feel more believable, but do not overwhelm the player with meaningless clutter.

Every addition should serve at least one purpose: beauty, atmosphere, navigation, storytelling, interaction, exploration, or gameplay.

## Make the world readable

The player should immediately understand the important shapes in the scene.

Important paths should be visible. Doors should look like entrances. Climbable surfaces should be recognizable. Interactive objects should stand out naturally. Treasure should be rewarding to find.

Avoid making the world so dark that the player cannot see, so bright that the colors wash out, or so detailed that important gameplay elements disappear.

Check the scene from the actual gameplay camera, not just from a beautiful editor angle.

A location must still look good when the player walks through it.

---

# PART 3 — CHARACTERS MUST LOOK LIKE REAL CHARACTERS, NOT PLACEHOLDERS

Characters are one of the most important parts of Numeria.

Inspect every character model and determine whether it has a recognizable silhouette, attractive proportions, readable facial features, good colors, and a consistent style.

I want appealing, anime-inspired, cartoon fantasy characters with personality.

Use stylized proportions, expressive eyes, distinctive hair, carefully shaped faces, and recognizable clothing.

Pointed ears are appropriate for elven characters. Hairstyles can include spikes, tufts, bangs, and other stylized shapes.

Give different characters different faces, hairstyles, clothing silhouettes, colors, heights where appropriate, and personalities.

Do not create a village full of identical people wearing different colored shirts.

Avoid generic AI-looking faces, strange facial markings, awkward freckles that were not intentionally designed, weird red rings around mouths, distorted cheeks, excessively sharp chins, or noses that look malformed.

Use attractive, deliberate facial proportions. Subtle pink blush lines can work for the intended anime-inspired style, but they should be consistent and intentional rather than randomly applied to every character.

Inspect facial details at actual gameplay distance.

Make sure the eyes face the correct direction, the mouth sits naturally on the face, the hair does not intersect the eyes, ears do not float away from the head, and clothing fits the body.

Check whether characters look good from the front, side, back, and during movement.

If a character looks bad, do not excuse it by saying the character technically exists. Improve the character.

## Animation and life

Characters should not feel like stiff statues.

Give characters suitable idle poses, walking, running, turning, interacting, reacting, and other appropriate animations.

Avoid unnecessary repetitive breathing bobbing or constant unnatural movement.

Characters should not slide across the ground when they should be walking. Feet should remain reasonably aligned with the ground. Turns should not be instantaneous unless the movement style calls for it.

Make animation transitions smooth.

Give NPCs believable behavior where appropriate: looking around, tending a shop, sitting, guarding a gate, talking to another character, watching wildlife, or reacting when the player approaches.

Keep the scope practical. A few well-executed behaviors are better than dozens of broken behaviors.

---

# PART 4 — BUILD A WORLD THAT FEELS LIKE A PLACE

The world should feel like a place people live in, not a collection of unrelated assets scattered across a map.

Review the layout of every existing region.

Ask yourself:

- Does this area have a clear identity?
- Is there a reason to explore it?
- Can the player recognize important landmarks?
- Are the distances between locations enjoyable?
- Does the terrain guide exploration naturally?
- Are there visual rewards for reaching high places?
- Are there secrets behind buildings, under bridges, near trees, and along unusual paths?
- Does the world tell stories without requiring a dialogue box?
- Does each location feel different from the last?
- Are there places that feel empty, unfinished, or confusing?

Fix the areas that fail these tests.

## Sun Meadow

Make Sun Meadow feel like a memorable, inviting fantasy landscape.

Use a beautiful hilltop castle, terracotta rooftops, timber cottages, a pond or fountain, attractive grass, flowers, fences, sheep, winding footpaths, and warm golden light.

Create a pleasing composition in which the player can recognize the castle and other landmarks from a distance.

Use elevation to make the environment interesting.

Add details such as small gardens, wooden gates, laundry lines, little stone walls, carts, market objects, paths, and tucked-away places to explore.

Give the area a peaceful atmosphere that contrasts with more dangerous locations later in the adventure.

Make the castle feel important rather than like an ordinary house enlarged several times.

## Oakstead and village environments

Make villages feel lived in.

Use varied roof heights, house shapes, chimneys, windows, doors, signs, fences, gardens, wells, shops, and distinct gathering spaces.

Build clear streets and paths rather than leaving the player to wander through random building placement.

Add NPCs with meaningful roles and different appearances.

Create visual landmarks that help the player navigate without constantly opening a map.

Give the village small secrets, unusual corners, hidden objects, and environmental storytelling.

## Castle architecture

Improve towers, battlements, doors, windows, stonework, flags, wooden beams, interior halls, courtyards, stairs, gates, and defensive walls.

Create depth through geometry and material variation rather than relying exclusively on flat textures.

If the castle is visible from far away, make sure its silhouette is recognizable.

Avoid enormous featureless cubes and repetitive walls.

## Walls, mountains, and boundaries

Make the world feel contained by believable terrain.

Use mountains, cliffs, forested hills, ruined walls, and natural barriers.

Where appropriate, create a moat, a chain-operated drawbridge, and a fortified entrance.

Make sure barriers have correct collision and that the player cannot walk through mountains, walls, or closed gates.

If an area is intentionally inaccessible, make the boundary feel like part of the world rather than an accidental invisible wall.

## Caves, holes, ruins, and hidden entrances

Make entrances look like places the player wants to investigate.

Use rock formations, wooden supports, moss, roots, broken masonry, unusual lighting, and distinctive environmental clues.

For entrances that transition to another area, use a deliberate fade or other polished transition.

Never leave the player staring at a black void, an exposed loading state, or a broken scene.

---

# PART 5 — GRASS, TREES, FLOWERS, AND NATURAL ENVIRONMENTS

Nature is a major part of the game's beauty.

Inspect the existing grass and vegetation carefully.

Grass should not look like a perfectly flat green carpet. Trees should not look like identical lollipops unless a specific stylized design calls for that shape.

Use several complementary plant silhouettes and variations in scale, color, and density.

Create natural groupings. Use open grassy spaces, denser vegetation near forest edges, flowers beside paths, and occasional distinctive trees that become landmarks.

Avoid obvious repeating patterns and random noise that makes everything look messy.

Make tree trunks connect naturally to the ground. Keep branches and leaves from awkwardly clipping through nearby objects.

Check that grass does not grow through buildings, cover important pathways, or obscure the player's feet excessively.

Where practical, add subtle wind movement to grass, leaves, flags, and flowers.

Keep movement restrained and consistent. The entire world should not shake constantly.

Use performance-conscious instancing or other efficient techniques when large quantities of vegetation are needed.

## Cutting grass

Where the game supports a sword, allow appropriate grass patches to be cut.

The sword should trigger the interaction when the blade actually reaches the grass.

Use a short cutting sound, a clear visual response, and optionally small particles or leaves.

Some grass can reveal collectible items or small rewards, but do not make every patch produce treasure.

Prevent the player from collecting the same reward repeatedly from a single patch.

Do not let grass disappear in a way that leaves ugly holes or broken geometry.

If possible, use several grass models so cutting grass feels varied.

## Trees and environmental interaction

Consider which objects should be interactive.

Trees might contain hidden objects, respond to a strike, or reveal something unusual in specific locations.

Bushes can rustle. Flowers can sway. Signs can be read. Stones can conceal secrets. Hollow tree trunks can hide entrances.

Do not make every tree destructible. Use meaningful design decisions.

---

# PART 6 — MOVEMENT MUST FEEL GOOD

Movement is not just a technical requirement. It is the way the player experiences the entire world.

Inspect the actual movement controller and improve its feel.

Test walking, running, stopping, turning, jumping, falling, landing, climbing, swimming if supported, riding the horse, and interacting with objects.

Look for acceleration that feels wrong, excessive sliding, awkward rotation, jerky transitions, inconsistent movement speed, poor collision, animation mismatches, and camera problems.

Movement should be responsive without feeling completely weightless.

The player should feel in control.

## Running and turning

Make movement responsive and predictable.

Avoid sudden teleport-like rotation, sliding feet, characters rotating in the wrong direction, or input that continues after the player releases the control.

Check movement against walls, corners, narrow bridges, stairs, slopes, and uneven terrain.

## Jumping

Give jumping an understandable takeoff, arc, and landing.

Make sure the character cannot jump through ceilings or fall through the floor.

Prevent accidental repeated jumps when the player lands.

Use appropriate landing feedback and sound.

Make the jump height and distance consistent with the intended game design.

## Backflips and side jumps

Where appropriate, implement classic adventure-game evasive movement.

A backflip should have a distinct animation, a clear arc, and useful movement.

A side jump should move the player sideways rather than merely playing an animation while standing still.

These actions should not trigger randomly when the player is simply trying to walk.

Make the controls accessible and avoid complicated input combinations that are difficult on an iPad.

## Lock-on targeting

If lock-on combat is supported, improve its targeting behavior.

The target indicator should identify a real target.

The player should be able to circle an enemy, face it, strafe, and perform appropriate attacks.

The camera should help the player understand the fight without spinning wildly or getting trapped inside walls.

Test switching targets, losing line of sight, defeating a target, and moving between enemies.

## Camera

Inspect the camera from the perspective of an actual player.

Prevent excessive shaking, sudden clipping, walls blocking the view, awkward angles, and uncontrolled rotation.

Keep the player visible.

Use camera movement to support exploration, combat, jumping, and important discoveries.

Do not add cinematic camera effects that make ordinary movement frustrating.

---

# PART 7 — MAKE THE SWORD FEEL LIKE A REAL SWORD

Combat must be satisfying.

A sword slash should not feel like a character briefly waving a stick.

Inspect the full attack sequence:

1. Input.
2. Attack startup.
3. Sword movement.
4. Active hit window.
5. Collision and damage.
6. Enemy reaction.
7. Sound effect.
8. Visual feedback.
9. Recovery.
10. Return to normal movement.

Make these stages fit together.

Add or improve distinct sword-swing sounds. Use a light swish for fast attacks and a heavier sound for stronger attacks where appropriate.

Make sure the sound plays at the right moment rather than before the sword moves or long after the attack ends.

Add subtle hit effects when appropriate, such as sparks, particles, or a small impact flash.

Enemies should react when struck.

Prevent the sword from dealing unlimited damage simply because the attack animation overlaps the same enemy for several frames.

Do not let attacks pass through walls and hit enemies on the other side.

Make attack timing consistent and fair.

If multiple attack types exist, give them useful differences in speed, range, recovery, or damage.

Add satisfying feedback without flooding the screen with enormous explosions.

Make sure the sword looks good in the character's hand and does not float, clip through the wrist, or point in the wrong direction.

Inspect the sword model from multiple angles.

---

# PART 8 — ENEMIES NEED PERSONALITY AND GOOD BEHAVIOR

Enemies should not merely stand still waiting to be hit.

Where appropriate, give enemies idle behavior, patrols, detection, approach behavior, attacks, recovery, damage reactions, defeat behavior, and appropriate sounds.

Make their behavior readable enough that the player can learn their patterns.

Avoid enemies that spin uncontrollably, slide across the floor, attack from impossible distances, become stuck on walls, or continue attacking after defeat.

Create meaningful differences between enemy types.

Some can be quick and weak. Others can be slow and powerful. Some might guard an area, protect an object, or require a particular tactic.

Ensure enemies work correctly with the camera, lock-on system, sword, shield, player health, and collision.

If a feature is too large to implement properly in the current architecture, make a smaller version that works reliably.

Do not create a complicated enemy system that breaks basic combat.

---

# PART 9 — BLOCK PUSHING AND PHYSICAL PUZZLES

I specifically want puzzles where the player can push blocks.

The interaction should feel deliberate and physical.

When the player approaches a suitable block, faces it, and holds the appropriate interaction button while pushing forward, the character should enter a pushing state.

The character should brace against the block.

The block should move a short distance.

There should be a brief pause.

Then it should move another short distance while the player continues pushing.

The intended feeling is:

**BRACE — SCOOT — PAUSE — SCOOT — PAUSE — SCOOT.**

Do not simply slide the block continuously like a frictionless object.

Make the character's hands and body align reasonably with the block.

Give the movement a suitable scraping or stone-shifting sound.

Make the block stop cleanly when the input is released, the destination is blocked, or the movement is no longer valid.

Use collision-aware movement. Never let blocks pass through walls, other blocks, doors, or the floor.

Where appropriate, use blocks to solve puzzles involving switches, pressure plates, ledges, gaps, and door mechanisms.

Make sure the puzzles can actually be solved.

If a block must move along a grid, make its movement consistent and ensure it cannot end in an unusable half-position.

Use clear visual and audio feedback when a block activates a switch.

Do not make pushing blocks possible everywhere. Designate appropriate objects and locations for the mechanic.

---

# PART 10 — TREASURE CHESTS, LADDERS, VINES, BOMBS, AND ADVENTURE MECHANICS

I want Numeria to capture the joy of discovering a world full of things to interact with.

Look for opportunities to implement the following mechanics where they fit the existing game.

## Treasure chests

Create attractive treasure chests with distinct shapes, lids, hinges, and materials.

When opened, the lid should animate rather than simply disappear.

Play an appropriate opening sound.

Make the reward presentation satisfying.

Use different chest designs for ordinary rewards, important rewards, and rare treasures.

Prevent repeated reward exploitation.

Ensure the player can open the chest from a sensible position.

If a chest contains a key item, record that item correctly in the inventory.

## Ladders

Create usable ladders with sensible climbing behavior.

The character should attach to the ladder, climb upward or downward, and detach safely at the top and bottom.

Prevent climbing through walls, getting stuck at the top, or falling through platforms.

Use appropriate climbing animations and movement constraints.

## Climbing vines

Create vines that clearly communicate where climbing is possible.

The player should be able to attach, climb, stop, and detach without awkward movement.

Use vines as part of level design and exploration.

Make sure the character does not climb invisible sections or detach into an impossible position.

## Bombs and destructible obstacles

Where appropriate, let bombs destroy designated rocks or obstacles.

Use a readable fuse or activation period, a suitable sound, an explosion effect, and a clear response from the environment.

Do not let bombs destroy arbitrary scenery or damage the player unfairly through walls.

Give destructible obstacles visual clues that something might be hidden behind them.

Make sure explosions cannot repeatedly trigger the same obstacle or duplicate its reward.

## Grass, switches, keys, doors, and secrets

Create consistent interaction rules.

A key should unlock the correct door.

A switch should activate the mechanism it controls.

A hidden entrance should lead somewhere real.

A collectible should enter the inventory.

A puzzle reward should remain collected after the player leaves and returns, unless the design intentionally says otherwise.

Never implement an interaction that appears to work but silently does nothing.

---

# PART 11 — WATER, HEAT, DARKNESS, AND DUNGEON ATMOSPHERE

Dungeons should feel different from villages and fields.

Use lighting, geometry, sound, layout, and environmental effects to create distinct moods.

Some areas can be damp and echoing. Others can be hot, dark, ancient, overgrown, or mysterious.

## Water

If swimming is supported, make the water surface visually distinct from the terrain beneath it.

Use appropriate splashes, swimming movement, and underwater or shoreline sounds.

Prevent the player from walking through deep water as if it were ordinary ground unless that is intentional.

Make shorelines and water boundaries work correctly.

Use reflections or transparency only when they improve the actual scene and remain performant.

## Heat and fire

Use appropriate warm lighting, embers, torches, smoke, and sound.

If an area requires protection or a special item, communicate that requirement fairly.

Do not randomly damage the player without clear feedback.

Ensure fire effects do not obscure the entire scene.

## Darkness and lanterns

Dark areas should be atmospheric without being unplayable.

Use lanterns, torches, glowing objects, and localized lighting to guide exploration.

If the player can carry a lantern, give it a real purpose.

Make sure the light follows the character correctly and does not produce distracting flicker or severe performance problems.

## Dungeon puzzles

Build puzzles from the mechanics that actually exist.

Combine switches, blocks, doors, keys, movable objects, ladders, vines, environmental hazards, and hidden passages where appropriate.

Introduce concepts clearly before combining them into harder challenges.

Make puzzle solutions logical.

Give feedback when the player is on the right track.

Never require an arbitrary action that has no visual, audio, or contextual clue.

---

# PART 12 — THE HORSE MUST FEEL LIKE A REAL PART OF THE ADVENTURE

The horse should not be a temporary visual object that happens to move.

Inspect the horse model, animation, controls, collision, mounting, dismounting, sound, and relationship to the environment.

The horse should have a recognizable silhouette and a pleasant stylized appearance.

Make the horse's legs and body move appropriately while walking, trotting, or galloping.

Prevent the horse from sliding across the ground or moving sideways unnaturally.

Make mounting and dismounting reliable.

Do not let the player mount the horse through a wall or from an absurd distance.

The horse should be useful for traveling through appropriate outdoor areas.

Keep the intended restriction that the horse is for the field and other suitable outdoor areas, not ordinary indoor spaces or dungeons.

## Carrots and stamina

If the six-carrot riding system is present or appropriate to the existing design, make it work consistently.

Carrots should represent a limited boost resource.

Using a carrot should produce an immediate, understandable effect.

The supply should recover according to a deliberate timing rule.

Do not let the player exploit the system to maintain unlimited boosts if the mechanic is intended to involve timing.

Show the available carrots clearly without taking over the screen.

## Horse sound and behavior

Add suitable hoofbeats, movement sounds, and occasional neighing where appropriate.

Do not play a neigh every few seconds on a repetitive loop.

Vary the timing and intensity naturally.

The horse should not walk through fences, buildings, walls, or the player.

Make the riding camera comfortable and ensure that steering remains predictable.

---

# PART 13 — MUSIC, INSTRUMENTS, AND A BEAUTIFUL SOUND WORLD

Sound is not an afterthought.

Inspect the entire game for silent interactions, missing sound effects, repetitive loops, abrupt audio transitions, incorrect volume levels, and sounds that play at the wrong time.

Build a consistent audio identity for Numeria.

The game should have a recognizable atmosphere even when the player is not looking directly at the screen.

## Environmental audio

Consider suitable sounds for:

- Wind in fields.
- Leaves rustling.
- Birds calling.
- Sheep bleating.
- Water flowing.
- Water splashing.
- Village ambience.
- Footsteps on grass.
- Footsteps on stone.
- Footsteps on wood.
- Wooden doors opening.
- Heavy gates moving.
- Chest lids opening.
- Coins and collectibles.
- Sword swings.
- Sword impacts.
- Shield impacts.
- Enemy movement.
- Enemy defeat.
- Bomb fuses and explosions.
- Block pushing.
- Ladder climbing.
- Vines and environmental interactions.
- Horse hooves.
- Horse neighing.
- Dungeon ambience.
- Torches and fire.
- Cave echoes.
- Puzzle mechanisms.
- Secret entrances.
- Important discoveries.

These are opportunities, not an excuse to add every sound everywhere.

Choose sounds that match the scene.

Use subtle variation to prevent obvious repetition.

Do not play outdoor birds inside every dungeon.

Do not make footsteps louder than the music or dialogue.

Do not let sound effects become painfully loud.

## Sword sound effects

This is particularly important.

I want a clear, satisfying sound when the sword slashes.

The sound should synchronize with the motion.

Different attacks can have different sounds.

A successful hit should sound different from a swing that hits nothing.

A heavy attack should have more weight than a small movement.

## Music

Use original or properly licensed music and audio assets.

Give different locations their own musical identity.

Peaceful villages should feel warm and welcoming. Open fields should feel adventurous. Caves should feel mysterious. Dangerous places should create tension. Important discoveries should feel memorable.

Avoid a single generic music loop for the entire game.

Transitions between tracks should not produce abrupt silence, clicks, or overlapping chaos.

Provide sensible volume control if the game has a settings system.

Respect browser audio restrictions. If audio playback requires user interaction, start it in a compliant way.

## Musical instruments

Where appropriate to Numeria's existing design, make instruments usable by the player.

A flute, ocarina-like instrument, or other fantasy instrument could play simple melodies.

A song should produce a meaningful response when used in the correct place.

For example, a melody might activate a special object, reveal a secret, or communicate with a character.

Do not add a musical interface that cannot actually play notes.

---

# PART 14 — CROSSES, GRAVESTONES, BOOKS, AND CHRISTIAN-FRIENDLY WORLD DETAILS

I am a Christian, and I am completely comfortable with crosses appearing in Numeria as natural parts of its world.

Feel free to include crosses in appropriate places.

For example, some gravestones may have crosses. Some old books may contain cross-shaped decorations or Christian references. A chapel, small roadside memorial, cemetery, or other suitable location could include Christian imagery if it fits the world's design.

**Do not put crosses on every gravestone, every book, every building, or every object.** Variety is important.

Some gravestones can have crosses, some can have carved flowers, some can have names and dates, and others can have different simple decorations.

Some books can have crosses on their covers, while others can feature geometric patterns, emblems, titles, or illustrations.

Make the Christian imagery tasteful and integrated into the environment rather than randomly pasted onto objects.

Use the same attention to detail for other environmental storytelling.

Books can have distinctive covers, shelves, titles, and purposes.

Gravestones can have weathering, moss, readable inscriptions where appropriate, and different silhouettes.

Old ruins can contain clues about the people who built them.

A small memorial can tell a story without a long explanation.

A chapel, if included, should feel peaceful and thoughtfully designed.

Do not force religious imagery into every location. The goal is a world that can naturally contain Christian symbols, not a world in which every object looks the same.

Continue developing Numeria's own identity and lore.

---

# PART 15 — INVENTORY, ITEMS, AND THE BACKPACK

The inventory should be useful, clear, and satisfying.

Inspect the backpack interface and improve its layout, icons, spacing, readability, and responsiveness.

The inventory should work well on an iPad.

Make sure buttons are large enough to tap and that important information is easy to understand.

Organize items into sensible slots.

Make collected items appear in the correct locations.

Prevent duplicate or phantom items.

If an item can be equipped, make sure equipping it actually changes the appropriate gameplay behavior.

If an item can be consumed, make sure the quantity updates correctly.

If an item is a quest item, ensure the relevant quest system recognizes it.

Use distinct icons and visual designs.

Avoid generic placeholder squares when a proper icon is practical.

Make sure menus can be opened and closed reliably and that the player cannot accidentally move or attack while navigating a menu unless intended.

Preserve progress correctly.

---

# PART 16 — UI AND IPAD CONTROLS

The game must remain comfortable to play on an iPad.

Keep the interface minimal and readable.

Avoid filling the screen with dozens of buttons.

Use touch-friendly controls, clear icons, sensible spacing, and appropriate visual feedback.

Make the most important actions easy to reach.

If an action button appears only in relevant situations, make sure it appears at the correct time and disappears when it is no longer needed.

## Contextual action prompts

Use a clear interaction system.

A blue circular action indicator with suitable A/B-style prompts can communicate the available action.

The prompt should match the actual action.

If the player approaches a chest, show the appropriate opening action.

If the player approaches a ladder, show the climbing action.

If the player stands beside a pushable block, show the pushing action.

Do not display an interaction prompt when the target is out of reach or behind an obstacle.

Do not let several overlapping prompts fight for attention.

## Touch reliability

Test tapping, holding, dragging, releasing, and pressing multiple controls when appropriate.

Avoid controls that get stuck in a pressed state.

Prevent accidental browser scrolling, selection, or other unwanted gestures during gameplay where appropriate.

Make sure the controls work at different screen sizes and aspect ratios.

If keyboard controls also exist, preserve them.

---

# PART 17 — STORY, CHARACTERS, AND EMOTIONAL DEPTH

Numeria should feel like an adventure worth experiencing.

Preserve the existing story and improve how the game communicates it.

Use dialogue, character behavior, environments, music, and visual events together.

Do not rely exclusively on enormous blocks of text to explain everything.

Give important characters recognizable personalities.

Make conversations feel connected to the situation.

Let characters react to significant events.

Use quiet moments as well as exciting moments.

If the existing story contains sadness, loss, mystery, friendship, courage, or hope, give those moments enough space to matter.

Where appropriate to the established narrative, use meaningful time progression, changing environments, growing plants, altered settlements, or characters who remember earlier events.

If a three-year time skip is part of the established story, make the world reflect that passage of time instead of merely changing a line of dialogue.

A world should visibly remember what happened.

Use environmental storytelling to show consequences.

A damaged building might later be repaired. A previously empty field might grow into a garden. A character might move to a new location. A previously inaccessible region might open after a major event.

Only implement changes that make sense within the actual story.

Do not randomly rewrite established characters or remove story elements just to make a new mechanic easier.

---

# PART 18 — SECRETS, COLLECTIBLES, AND EXPLORATION

Exploration should reward curiosity.

Look for natural opportunities to hide interesting things.

Consider:

- Secrets behind waterfalls.
- Small caves in hillsides.
- Hidden paths behind buildings.
- Unusual trees.
- Objects beneath bridges.
- Rooftops that can be reached.
- Suspicious walls.
- Small islands.
- Secret rooms.
- Ancient ruins.
- Hidden treasure chests.
- Optional puzzles.
- Special collectibles.
- Strange environmental details.
- Characters who share hints.
- Places that become accessible later.
- Objects that reward careful observation.

Do not scatter random collectibles everywhere without purpose.

Use clues.

A suspicious rock formation might suggest a bombable wall. A strange marking might suggest a hidden entrance. A character might mention a landmark. A trail of unusual flowers might lead somewhere interesting.

Give exploration a satisfying rhythm: curiosity, investigation, discovery, reward.

Do not hide critical progression behind an obscure secret unless the game clearly teaches the required clue.

Make optional discoveries worthwhile without making them mandatory.

---

# PART 19 — WILDLIFE AND ANIMALS

Animals should help the world feel alive.

Inspect existing animal models, animations, movement, sounds, and interactions.

Sheep should not look like cubes with faces attached.

Birds should not teleport awkwardly around the scene.

Animals should not clip through walls or get trapped permanently inside objects.

Give them simple, believable behavior.

Some animals can wander. Some can graze. Some can rest. Some can react to the player.

Do not simulate complex intelligence when a small behavior system would create a better result.

## Chickens

If chickens are present, make their behavior feel natural.

If the player runs through a chicken, it can flap its wings, scatter feathers, and run away briefly.

If the player approaches slowly, the chicken can remain calm or continue pecking at the ground.

Use a reasonable reaction distance and cooldown.

Do not make chickens fly endlessly, become permanently hostile, or launch into the air for no reason.

Give them a suitable clucking sound and restrained movement.

Make sure their reaction cannot break collision or movement.

---

# PART 20 — LIGHTING, SHADOWS, MATERIALS, AND ATMOSPHERE

Lighting can transform an ordinary scene into a memorable one.

Inspect the lighting in every major location.

Use warm sunlight for peaceful outdoor environments, cool or muted lighting for mysterious places, and carefully placed light sources for interiors.

Make sure the player and important objects remain visible.

Avoid excessive bloom, overwhelming fog, washed-out colors, harsh black shadows, and materials that look shiny for no reason.

Use a coherent palette.

Check the interaction between lighting and textures.

A green field should not become gray because of poor lighting. A wooden house should not look like metal. Stone should have appropriate color and roughness.

Add shadows where they improve depth and readability.

Avoid expensive effects that provide little visible benefit.

Check lighting at different times of day if a day-night system exists.

Do not add a complicated day-night system merely to make the game more sophisticated if the existing world would benefit more from fixing its basic lighting.

---

# PART 21 — WATER, PARTICLES, AND SPECIAL EFFECTS

Use visual effects to reinforce important actions.

A collectible might sparkle subtly.

A sword hit might produce a brief impact effect.

A waterfall might create a little mist.

A bomb might create a controlled explosion.

A magical object might glow gently.

A secret entrance might produce a brief visual cue.

Use particles sparingly and intentionally.

Do not cover the screen in effects.

Make sure particles disappear correctly and do not accumulate forever.

Avoid excessive transparency sorting problems, flickering, z-fighting, and effects that render through walls unexpectedly.

Ensure that effects work on the actual target hardware.

---

# PART 22 — SOUND AND VISUAL FEEDBACK FOR EVERY IMPORTANT ACTION

Inspect every major player action and ask whether the player receives clear feedback.

When the player picks something up, is there a sound?

When a chest opens, is there a satisfying response?

When a door unlocks, can the player tell?

When a switch activates, does something visibly or audibly change?

When the player takes damage, is the event understandable?

When a puzzle is solved, does the game acknowledge the achievement?

When a hidden passage opens, is the discovery noticeable?

When the player swings a sword, does the motion feel connected to the sound?

When the player pushes a block, does the object feel heavy?

When a horse accelerates, does its movement feel different?

Make important interactions feel connected rather than silent and disconnected.

Avoid excessive screen shake, flashing, or loud effects.

Feedback should help the player understand what happened.

---

# PART 23 — FIX COLLISION, PHYSICS, AND WORLD INTEGRITY

Technical problems can destroy immersion faster than almost anything else.

Inspect collision across the world.

The player should not pass through solid walls, floors, fences, trees, rocks, doors, or important scenery.

Objects should not hover above the ground unless they are intentionally floating.

Characters should not sink into the floor.

Pushable blocks should not pass through one another.

The horse should not walk through buildings.

Chests should not be placed inside walls.

Doors should not open into impossible geometry.

Ladders should connect to surfaces correctly.

Climbable vines should have clear attachment regions.

Platforms should be stable.

Jumping should not allow accidental passage through ceilings.

Fix collision problems systematically.

If a collider is too large or too small, correct it.

If a collision shape is unnecessarily complicated, consider a simpler reliable shape.

If a problem occurs only at a particular angle, reproduce that situation and investigate it.

Do not cover up a collision bug by moving the camera or hiding the affected object.

Fix the underlying problem.

---

# PART 24 — PERFORMANCE AND TECHNICAL QUALITY

Numeria must remain playable.

Inspect the rendering pipeline, scene complexity, resource loading, memory usage, and update loops.

Look for unnecessary object creation, expensive calculations repeated every frame, unbounded arrays, repeated event listeners, and resources that are never disposed of.

Use efficient approaches for repeated scenery.

Avoid creating hundreds of independent objects when instancing would be more suitable.

Do not load enormous assets when smaller assets would look equally good.

Avoid unnecessary network requests and large dependencies.

Keep loading times reasonable.

Make sure textures and models load reliably.

Avoid adding huge numbers of lights, particles, shadows, or transparent materials without testing their performance.

Pay special attention to iPad performance.

Do not improve a tree so much that the entire game begins stuttering.

Do not make every surface use an expensive shader.

Prioritize visible quality over invisible technical complexity.

If performance is poor, measure or isolate the cause instead of randomly removing features.

---

# PART 25 — FIX BUGS BEFORE THEY MULTIPLY

Do not assume that a bug is harmless because it appears only occasionally.

Look for:

- Characters getting stuck.
- Doors that do not open.
- Items that disappear.
- Duplicate rewards.
- Broken inventory updates.
- Unresponsive buttons.
- Repeated event handlers.
- Incorrect scene transitions.
- Camera clipping.
- Audio continuing after leaving a scene.
- Animations failing to stop.
- Objects spawning inside walls.
- Enemies attacking after defeat.
- The player falling through terrain.
- Incorrect save data.
- Missing textures.
- Console errors.
- Memory leaks.
- UI elements covering one another.
- Mobile touch events firing twice.
- Broken keyboard controls.
- Interaction prompts appearing incorrectly.
- State updates that do not match the visible world.

For each issue, reproduce it where possible, identify the cause, fix it, and test again.

Do not make speculative changes to unrelated systems without understanding the consequences.

If a bug cannot be reproduced, inspect the relevant logic and add appropriate safeguards.

Preserve compatibility with existing progress and save data whenever practical.

---

# PART 26 — MAKE THE CODEBASE BETTER, NOT JUST THE SCREENSHOT

Keep the code maintainable.

Use clear names, sensible component boundaries, consistent data structures, and reusable systems.

Avoid creating several conflicting implementations of the same mechanic.

If there is already an interaction system, improve it rather than creating a completely separate system that behaves differently.

If the same sound plays in several places, consider a consistent way to manage it.

If different scenes use similar doors, switches, or chests, share reliable behavior where appropriate.

Do not overengineer.

Do not rewrite every file simply because you prefer a different style.

Make changes that improve reliability, clarity, performance, or gameplay.

Preserve existing project conventions.

Keep the actual game architecture working.

---

# PART 27 — TEST THE REAL GAME AFTER MAKING CHANGES

Testing is part of the implementation, not an optional final step.

Run the available project checks.

Use the existing development commands and test setup.

Check build errors, type errors, lint errors where configured, and runtime exceptions.

Open the game in the actual available browser environment when possible.

Inspect the main gameplay experience.

Test movement, interactions, menus, and transitions.

Test the scenes you modified.

Test both ordinary behavior and edge cases.

For example:

- Can the player open a chest twice?
- Can the player push a block into a wall?
- Can the player get stuck between a ladder and a wall?
- Can a defeated enemy still hurt the player?
- Can the player mount the horse indoors?
- Can the player trigger a reward repeatedly?
- Can the player escape the intended map boundary?
- Does the game remain responsive after many interactions?
- Does the UI still fit on a small screen?
- Do the audio systems behave properly after scene transitions?

Fix regressions before moving on when possible.

Do not report tests as passed unless they actually ran and passed.

Keep a distinction between changes that are implemented, changes that are verified, and changes that remain incomplete.

---

# PART 28 — SEARCH THE ENTIRE GAME FOR THINGS THAT LOOK WRONG

This section is especially important.

I do not want you to focus only on the features I explicitly mentioned.

Actively inspect the game for problems that I have not named.

Look at the game as if you were a picky professional reviewer who is determined to find every weakness.

Ask yourself:

"What is the ugliest object in this scene?"

"What looks like a placeholder?"

"What feels cheap?"

"What is technically functional but not satisfying?"

"What looks good from one direction but terrible from another?"

"What makes this feel like a prototype instead of a finished game?"

"What is missing that a player would naturally expect?"

"What is inconsistent with the rest of the art style?"

"What would make exploration more exciting?"

"What would make this interaction more satisfying?"

"What causes unnecessary frustration?"

"What small detail could make this location memorable?"

"What would a skilled Zelda-inspired game designer notice immediately?"

"What could I improve without asking the player to explain the problem?"

"What is broken only under unusual conditions?"

"What is present in the code but never actually used?"

"What is referenced but missing?"

"What works on a desktop but fails on a touch device?"

"What is silently failing?"

"What could be much simpler and more reliable?"

"What could be much more beautiful without sacrificing performance?"

Use these questions to generate your own improvement tasks.

Then implement the most valuable ones.

Do not just write a list of answers to these questions. Turn the answers into real improvements.

---

# PART 29 — MAKE THE GAME FEEL FINISHED

Polish is the difference between a feature existing and a feature feeling complete.

Inspect all the transitions between actions and states.

Does the character stop moving naturally?

Does the sword return to the correct position?

Does the camera recover after combat?

Does the inventory close properly?

Does the horse stop when the player releases the control?

Does the chest lid finish its animation?

Does a switch remain activated?

Does a door stay open when it should?

Does the sound stop when it should?

Does the scene transition hide loading?

Does the player understand what happened?

Does the world look coherent immediately after an action?

Fix awkward gaps between systems.

A polished game should not feel like a collection of separate programming assignments.

Movement, animation, sound, effects, UI, collision, and game logic should cooperate.

---

# PART 30 — CREATE MEMORABLE MOMENTS

Look for opportunities to create little moments that players will remember.

A distant castle appearing over a hill.

A quiet village at sunset.

A hidden room behind an ordinary-looking wall.

A chest opening in a dark chamber.

A horse galloping through a field.

A drawbridge lowering with a heavy chain sound.

A mysterious book found in an abandoned house.

A cross-marked gravestone in an old cemetery.

A waterfall hiding a small cave.

A character recognizing the player after an important event.

A puzzle that makes the player feel clever.

A quiet melody that opens a secret passage.

A beautiful overlook reached after a difficult climb.

A forest path illuminated by warm shafts of light.

These are examples, not mandatory scripted scenes.

Create moments that fit Numeria's existing world.

Do not overload every minute with spectacle. Quiet moments make dramatic moments more meaningful.

---

# PART 31 — DO NOT DESTROY WHAT ALREADY WORKS

Before changing a major system, understand how it connects to the rest of the game.

Preserve working features.

Avoid unnecessary rewrites.

Avoid replacing good assets with worse ones.

Avoid removing content merely because it takes effort to maintain.

Do not introduce features that conflict with the established controls, story, art direction, or world layout.

If a new feature requires a larger change, make that change carefully and test the affected systems.

Keep backups or use version control appropriately.

Review the diff so you understand what changed.

If an experiment makes the game worse, revert or improve it.

Do not leave broken experiments in the main game just because you spent time creating them.

---

# PART 32 — PRIORITIZE THE BIGGEST IMPROVEMENTS

Do not spend all your time polishing tiny details while major problems remain.

Use this priority order as a guide:

**Priority 1: Broken or frustrating fundamentals.**
Crashes, build failures, broken controls, missing collision, unusable UI, major rendering defects, and progression-blocking bugs.

**Priority 2: The core gameplay experience.**
Movement, camera, combat, interaction, exploration, and the basic game loop.

**Priority 3: The most visible visual weaknesses.**
Poor character models, ugly terrain, repetitive buildings, bad lighting, missing environmental detail, and obvious placeholders.

**Priority 4: Audio and feedback.**
Missing sword sounds, silent interactions, weak animations, poor impact feedback, and repetitive ambience.

**Priority 5: Meaningful gameplay content.**
Puzzles, treasure, hidden areas, NPC behavior, secrets, and new interactions that fit the game.

**Priority 6: Fine polish.**
Small decorative improvements, minor animation refinements, extra sound variations, and subtle environmental details.

Adjust these priorities when the actual project reveals something more important.

---

# PART 33 — KEEP WORKING INSTEAD OF STOPPING AFTER THE FIRST SUCCESS

I want sustained autonomous development.

Do not stop simply because you have made one good improvement.

After finishing a feature, immediately consider what should come next.

After finishing a scene, inspect another scene.

After improving visuals, inspect audio.

After improving audio, inspect gameplay.

After implementing gameplay, test the UI.

After fixing a bug, check for similar bugs elsewhere.

After running tests, review the actual player experience.

After polishing the main path, look for optional exploration.

Continue until you have used the available time and execution opportunities productively.

If you can run a sequence of development, testing, and repair steps autonomously, do so.

If you can use available tools to inspect the repository, execute commands, examine screenshots, and make edits, use them.

Do not claim to have worked for hours if you did not.

Do not pretend that you can continue running indefinitely after your execution environment has stopped.

Instead, maximize the work you can actually perform in the available environment.

If you finish one batch of improvements and can continue, start the next batch without waiting for me to ask.

I want you to be proactive, practical, and persistent.

---

# PART 34 — YOUR FIRST ACTIONS

Begin by inspecting the actual Numeria project.

Determine:

- The project structure.
- The framework and rendering engine.
- The existing scenes and world regions.
- The player controller.
- The camera system.
- The interaction system.
- The inventory.
- The UI.
- The audio implementation.
- The existing character and environment assets.
- The current gameplay mechanics.
- The available testing commands.
- The biggest visible or technical weaknesses.

Then run the game and establish a baseline.

Create a prioritized working list of improvements.

Immediately start implementing the highest-value improvements.

Do not stop at the initial inspection.

Do not spend the entire session describing the project's architecture.

Do not create a replacement game.

Do not make a mockup and call it complete.

**WORK ON THE EXISTING NUMERIA GAME.**

Make improvements that can be observed in the actual experience.

After each meaningful batch of changes, run the appropriate tests and fix any new problems.

Then continue with the next batch.

---

# PART 35 — THE FINAL STANDARD

Before considering any major area finished, ask yourself whether it meets these standards:

**Visual quality:** Does it look intentionally designed, attractive, consistent, and appropriate for Numeria?

**Gameplay quality:** Does it work reliably and feel satisfying?

**Audio quality:** Does the sound fit the action, occur at the correct moment, and have an appropriate volume?

**Animation quality:** Does movement look natural for the stylized art direction?

**Interaction quality:** Can the player understand how to use it?

**Technical quality:** Does it avoid obvious bugs, broken collision, unnecessary performance costs, and inconsistent state?

**Exploration quality:** Does it give the player a reason to care about the world?

**Mobile quality:** Does it remain usable on an iPad?

**Integration quality:** Does it fit the existing game rather than feeling pasted on?

**Testing quality:** Have you verified what you can actually verify?

If the answer is no, determine whether a further improvement is worthwhile and implement it.

Do not demand perfection in every tiny detail before the game can progress. Use practical judgment. But do not confuse "it exists" with "it is good."

---

# YOUR CREATIVE FREEDOM

You are encouraged to invent new improvements that fit Numeria.

You can create environmental details, animations, sound variations, small secrets, NPC routines, puzzle improvements, interface refinements, and other features that support the established vision.

You do not need to ask me whether every gravestone should have a different shape, whether a village needs another bench, or whether a sword swing needs a better sound.

Use your judgment.

Christian imagery, including crosses, is welcome in appropriate places, with natural variation rather than repetitive decoration.

Keep the Ocarina of Time-inspired visual identity clear: charming low-poly environments, expressive stylized characters, memorable locations, satisfying interactions, secrets, puzzles, exploration, and adventure.

Do not copy assets or music from copyrighted games. Create original content inspired by the qualities that make adventure games memorable.

Preserve the game's identity, and use your creativity to make that identity stronger.

# THE MOST IMPORTANT INSTRUCTION

**DO NOT MERELY TELL ME WHAT SHOULD BE IMPROVED. IMPROVE IT.**

**DO NOT MERELY WRITE CODE. TEST IT.**

**DO NOT MERELY TEST IT ONCE. FIX WHAT YOU FIND.**

**DO NOT WAIT FOR ME TO NOTICE THE NEXT PROBLEM. FIND IT YOURSELF.**

**DO NOT STOP BECAUSE THE GAME LAUNCHES. KEEP POLISHING THE ACTUAL EXPERIENCE.**

Inspect. Decide. Implement. Test. Repair. Improve. Repeat.

Keep working through the biggest remaining opportunities for improvement, within your real execution limits.

When you reach a genuine stopping point, give me an honest report describing what you actually changed, what you tested, what is now better, and what still needs work.

Start now. Work directly on Numeria. Make the real game better.

**NUMERIA MUST BECOME MORE BEAUTIFUL, MORE RESPONSIVE, MORE IMMERSIVE, MORE FUN, MORE MEMORABLE, AND MORE FINISHED WITH EVERY PASS.**

NOW GET TO WORK!