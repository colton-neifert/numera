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
