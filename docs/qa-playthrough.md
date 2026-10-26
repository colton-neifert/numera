# QA play-through (automated)

Run: Mon Oct 26 2026 17:47:36 GMT-0500 (Central Daylight Time) against http://127.0.0.1:8080/. Script: `node scripts/qa-playthrough.mjs`.

Fresh save (localStorage cleared, test kit off) through the opening, every world in story order, to the credits.
Screenshots are in screenshots/qa-playthrough/ and are for the dev team only (later worlds are story spoilers).

## Summary

- softlock: 0
- error: 0
- bug: 0
- reach: 42
- actor: 0
- sound: 0
- note: 0

## Findings

- **reach** [cavern] chest csling (sling) not reached by a straight walk from the entrance — stopped 371.4 m away (a locked door or puzzle may be in the way)
- **reach** [cavern] chest cheart (heart) not reached by a straight walk from the entrance — stopped 177.9 m away (a locked door or puzzle may be in the way)
- **reach** [cavern] chest ccompass (compass) not reached by a straight walk from the entrance — stopped 135.4 m away (a locked door or puzzle may be in the way)
- **reach** [cavern] chest ccoin not reached by a straight walk from the entrance — stopped 565.4 m away (a locked door or puzzle may be in the way)
- **reach** [cavern] chest chook (hook) not reached by a straight walk from the entrance — stopped 501.4 m away (a locked door or puzzle may be in the way)
- **reach** [marsh] chest wc (heart) not reached by a straight walk from the entrance — stopped 245.8 m away (a locked door or puzzle may be in the way)
- **reach** [marsh] chest wc2 (heart) not reached by a straight walk from the entrance — stopped 256.0 m away (a locked door or puzzle may be in the way)
- **reach** [marsh] chest wc3 not reached by a straight walk from the entrance — stopped 377.8 m away (a locked door or puzzle may be in the way)
- **reach** [keep] chest kc not reached by a straight walk from the entrance — stopped 23.0 m away (a locked door or puzzle may be in the way)
- **reach** [grove] chest gc (bow) not reached by a straight walk from the entrance — stopped 245.8 m away (a locked door or puzzle may be in the way)
- **reach** [grove] chest gc2 (heart) not reached by a straight walk from the entrance — stopped 255.9 m away (a locked door or puzzle may be in the way)
- **reach** [grove] chest gc3 not reached by a straight walk from the entrance — stopped 377.8 m away (a locked door or puzzle may be in the way)
- **reach** [crater] chest fc not reached by a straight walk from the entrance — stopped 245.8 m away (a locked door or puzzle may be in the way)
- **reach** [crater] chest fc2 (heart) not reached by a straight walk from the entrance — stopped 255.9 m away (a locked door or puzzle may be in the way)
- **reach** [crater] chest fc3 not reached by a straight walk from the entrance — stopped 377.8 m away (a locked door or puzzle may be in the way)
- **reach** [lake] chest lc (boom) not reached by a straight walk from the entrance — stopped 245.8 m away (a locked door or puzzle may be in the way)
- **reach** [lake] chest lc2 (heart) not reached by a straight walk from the entrance — stopped 255.9 m away (a locked door or puzzle may be in the way)
- **reach** [lake] chest lc3 not reached by a straight walk from the entrance — stopped 377.8 m away (a locked door or puzzle may be in the way)
- **reach** [grave] chest nc not reached by a straight walk from the entrance — stopped 245.8 m away (a locked door or puzzle may be in the way)
- **reach** [grave] chest nc2 (heart) not reached by a straight walk from the entrance — stopped 255.9 m away (a locked door or puzzle may be in the way)
- **reach** [grave] chest nc3 not reached by a straight walk from the entrance — stopped 377.8 m away (a locked door or puzzle may be in the way)
- **reach** [waste] chest sc not reached by a straight walk from the entrance — stopped 245.8 m away (a locked door or puzzle may be in the way)
- **reach** [waste] chest sc2 (heart) not reached by a straight walk from the entrance — stopped 255.9 m away (a locked door or puzzle may be in the way)
- **reach** [waste] chest sc3 not reached by a straight walk from the entrance — stopped 377.8 m away (a locked door or puzzle may be in the way)
- **reach** [echo] chest ec not reached by a straight walk from the entrance — stopped 252.6 m away (a locked door or puzzle may be in the way)
- **reach** [echo] chest ec2 (heart) not reached by a straight walk from the entrance — stopped 262.7 m away (a locked door or puzzle may be in the way)
- **reach** [echo] chest ec3 not reached by a straight walk from the entrance — stopped 377.9 m away (a locked door or puzzle may be in the way)
- **reach** [ridge] chest rdc not reached by a straight walk from the entrance — stopped 245.8 m away (a locked door or puzzle may be in the way)
- **reach** [ridge] chest rdc2 (heart) not reached by a straight walk from the entrance — stopped 255.9 m away (a locked door or puzzle may be in the way)
- **reach** [ridge] chest rdc3 not reached by a straight walk from the entrance — stopped 377.8 m away (a locked door or puzzle may be in the way)
- **reach** [spire] chest spc not reached by a straight walk from the entrance — stopped 245.8 m away (a locked door or puzzle may be in the way)
- **reach** [spire] chest spc2 (heart) not reached by a straight walk from the entrance — stopped 255.9 m away (a locked door or puzzle may be in the way)
- **reach** [spire] chest spc3 not reached by a straight walk from the entrance — stopped 377.8 m away (a locked door or puzzle may be in the way)
- **reach** [fen] chest fnc not reached by a straight walk from the entrance — stopped 245.8 m away (a locked door or puzzle may be in the way)
- **reach** [fen] chest fnc2 (heart) not reached by a straight walk from the entrance — stopped 255.9 m away (a locked door or puzzle may be in the way)
- **reach** [fen] chest fnc3 not reached by a straight walk from the entrance — stopped 377.8 m away (a locked door or puzzle may be in the way)
- **reach** [hollow] chest hlc not reached by a straight walk from the entrance — stopped 245.8 m away (a locked door or puzzle may be in the way)
- **reach** [hollow] chest hlc2 (heart) not reached by a straight walk from the entrance — stopped 256.0 m away (a locked door or puzzle may be in the way)
- **reach** [hollow] chest hlc3 not reached by a straight walk from the entrance — stopped 377.8 m away (a locked door or puzzle may be in the way)
- **reach** [vault] chest vtc not reached by a straight walk from the entrance — stopped 245.8 m away (a locked door or puzzle may be in the way)
- **reach** [vault] chest vtc2 (heart) not reached by a straight walk from the entrance — stopped 255.9 m away (a locked door or puzzle may be in the way)
- **reach** [vault] chest vtc3 not reached by a straight walk from the entrance — stopped 377.9 m away (a locked door or puzzle may be in the way)

## Limits

- Reachability is a greedy straight walk from the entrance with doors in their starting state, so a chest behind a
  puzzle door shows as 'not reached'. Treat those as leads to check, not confirmed bugs.
- Bosses and puzzles are not solved by hand; each world is marked cleared through the store after the checks.
- Floating/clipping is checked from positions (jumps > 3 m in 0.5 s); visual clipping still needs eyes.

## Run 153 notes

- The opening now goes straight into play (no "Open the vale" hub page), so the old opening note is gone. 0 softlocks.
- The 42 reach rows are still the harness bug described in Run 152 (dungeon-local chest coordinates measured from
  overworld positions, the same 246/256/378 m distances in every world), not game bugs.
- The scripted walker warps, so the new Oakstead Field gates were checked by hand-driven browser runs instead:
  south and east gates both ways, the tree ring stops you on both sides, old saves in the ring resume at a gate.
