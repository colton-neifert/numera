# Brief 14 backlog

Self-found items, by bucket. [world] sections belong to the world agent, [char] sections to the character agent.

## [world] Found (Run 107)
Status: FIXED (commit) / OPEN / PROPOSED. Numbers come from real-input probes on the 8096 server.

### 1 Critical bugs
- FIXED d94dfdf: land foes walked into ponds, streams and the moat (Gray Fang e16 crossed the east stream: 15/108 frames wet). Now they stop at the shore (0/108).
- FIXED 54ca7a7 (Run 104): sword knockback 7.2 m threw Gray Fangs out of view; foes chased you anywhere. Now 2.0 m and a 16 m leash.
- FIXED 42866e6 (Run 104): Fang barked every frame on slow frames (267 barks). Now first sight + one per 2.8 s.

### 2 Major visual
- OPEN: broadleaf trees stand in the east stream (a trunk in the water at about (86,52), see run107/sheet-water-before-after.jpg). Tree placement only avoids ponds, not streams, creeks or the moat.
- OPEN: the stream's splash ring next to a still hero is huge (about 3 m across) and reads as a target decal.

### 5 World / exploration
- OPEN: Gale's balloon position isn't saved; after landing far away it is back at its home on reload (fine, but say so in Gale's line).

### 8 Performance / iPad
- OPEN: the box's software renderer runs about 1/50 real time, so frame timing can't be judged here; draw calls and triangles per region are measured instead (run107/tour.json).

### 9 Small polish
- OPEN: the hard 20 m foe leash runs before the shoreline check, so in theory it could pull a foe into water.

## [char] Found (Runs 101-106, character agent)
Status: FIXED (commit) / OPEN / PROPOSED. Depths are the lowest leg vertex compared with the standing sole (cm, < 0 = in the ground); skirt pokes are thigh vertices compared with the skirt's own surface. All from in-game probes (scripts in screenshots/run10x/).

### 2 Major visual
- FIXED 6deb9ba: climbing, the back thigh came out through the tunic skirt (worst 25.9 cm). Now worst 0.6 cm.
- FIXED 54ca7a7: seated thighs poked through the skirt by 1.4-1.9 cm. Now 0.8-1.0 cm; walk 0.7, run clear.
- FIXED e3d6827: forward thighs went through the longer skirt (sit 14.7, run 6.6, ride 5.4 cm). Now 1.6 / 3.2 / clear.

### 3 Movement / controls / animation
- FIXED decde39: no pull pose. He walked away from the stone with arms swinging and the sword out. Now he faces it, leans back, hands on its top edge (8-11 cm off), backward steps, sword sheathed. Tested on a real stone; the earlier "pull crash" did not reproduce (61 pulling frames, no errors).
- FIXED a8241ac: the jump tuck kicked the knees back (7-14 cm behind the hips, toes down). Now knees 14-21 cm forward, boots 5 cm higher than standing.
- FIXED 79af4a7: landing put the boots 11.1 cm into the ground. Now worst -4.0 cm, only on the first grounded frames (headless low fps).
- FIXED 41a3240: the faint ease-in put the legs 19.2 cm into the ground. Now worst -1.4 cm.
- FIXED 9e996d4 / f226777 / 763671d: push brace feet (-4..-8 -> about 0), faint kneel (-9..-22 -> +0.6), hurt flinch elbows bent backwards.
- OPEN: landing still dips about 4 cm for one or two frames when a short hop lands straight out of the tuck.
- OPEN: no sound when the sword goes to the sheath at the start of a pull (the sheath sound fires only for the push brace, in WorldCanvas).

### 9 Small polish
- OPEN: ride side-view probe camera frames the rider badly; ride skirt judged by numbers only.
