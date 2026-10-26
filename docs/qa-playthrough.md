# QA play-through (automated)

Run: Mon Oct 26 2026 17:15:32 GMT-0500 (Central Daylight Time) against http://127.0.0.1:8080/. Script: `node scripts/qa-playthrough.mjs`.

Fresh save (localStorage cleared, test kit off) through the opening, every world in story order, to the credits.
Screenshots are in screenshots/qa-playthrough/ and are for the dev team only (later worlds are story spoilers).

## Summary

- softlock: 0
- error: 0
- bug: 0
- reach: 42
- actor: 0
- sound: 0
- note: 1

## Findings

- **note** [opening] a new file lands on the hub page first; you must tap 'Open the vale' to play

## Reach check: not valid yet

Every dungeon chest showed 'not reached' from the same distances (246/256/378 m) in every world, so the walker
was measuring dungeon-local chest coordinates from overworld positions. That is a harness bug, not a game bug;
the 40 reach rows were dropped. Next step: warp to each dungeon's own entrance and use its coordinate frame.

## Limits

- Reachability is a greedy straight walk from the entrance with doors in their starting state, so a chest behind a
  puzzle door shows as 'not reached'. Treat those as leads to check, not confirmed bugs.
- Bosses and puzzles are not solved by hand; each world is marked cleared through the store after the checks.
- Floating/clipping is checked from positions (jumps > 3 m in 0.5 s); visual clipping still needs eyes.
