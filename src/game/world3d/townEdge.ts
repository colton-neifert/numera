// Brief 20 phase 3: the friendly blocker at the edge of Oakstead. Without a sword AND a shield, walking (or swimming)
// out past TOWN_EXIT_R turns the hero round and walks him a few steps back in, with Ash calling after him. It is not
// a wall: there is nothing to bump into, the game just takes the stick for a moment, the way OoT's Kokiri boy does.
import { useGame } from "../store";
import { blockLine, mayLeaveTown, TOWN_FAR_OUT, townOut } from "../townKit";
import { heightAt } from "./field";
import { live } from "./live";

let loadChecked = false;
/** Call when the meadow Player mounts, so an old save resuming outside town is checked once. */
export function resetTownEdge() {
  loadChecked = false;
}

/**
 * NUM-103 (Kal): the old Oakstead starting area is open completely. The friendly turn-back blocker is off, so a new
 * hero (even without sword and shield) can walk anywhere and is never turned round or walked back in.
 */
export const TOWN_EDGE_BLOCKER_ON = false;

/** Called every frame on the meadow once the spawn has placed the hero. */
export function watchTownEdge(dt: number, freeze: boolean) {
  if (!TOWN_EDGE_BLOCKER_ON) {
    if (live.townBack) {
      live.townBack = null;
      live.speed = 0;
    }
    return;
  }
  const g = useGame.getState();
  // NUM-88: town is the old green + home wood, the south road and the Oakstead hill (townKit TOWN_ZONES).
  const o = townOut(live.x, live.z);
  const tb = live.townBack;
  if (tb) {
    tb.t += dt;
    const dx = tb.x - live.x;
    const dz = tb.z - live.z;
    const r = Math.hypot(dx, dz);
    if (tb.t > 0.35 && r > 0.15) {
      const step = Math.min(r, 3.2 * dt);
      live.x += (dx / r) * step;
      live.z += (dz / r) * step;
      if (!live.swim) live.y = heightAt(live.x, live.z);
      live.speed = 3.2;
    } else live.speed = 0;
    // turn round first (0.35 s), then walk back in
    const want = Math.atan2(-dx, -dz);
    let turn = want - live.yaw;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    live.yaw += turn * Math.min(1, dt * 9);
    if (tb.t > 1.6 || (r <= 0.15 && tb.t > 0.6)) {
      live.townBack = null;
      live.speed = 0;
    }
    return;
  }
  if (!loadChecked) {
    loadChecked = true;
    if (live.realm !== "surface" || live.house || live.grottoIdx >= 0) return;
    // An old save that resumes outside Oakstead is already past the opening.
    if (o.out > -2 && !mayLeaveTown(g)) g.setQuest("leftTown", 1);
    return;
  }
  // Realms (the woods pockets, Sled Hill...) and grottos sit far off the map: being there is not "out of town".
  if (freeze || live.house || live.mounted || live.realm !== "surface" || live.grottoIdx >= 0) return;
  if (o.out <= 0) return;
  if (mayLeaveTown(g)) {
    if ((g.quests?.leftTown ?? 0) < 1) g.setQuest("leftTown", 1);
    return;
  }
  if (o.out > TOWN_FAR_OUT) {
    // Only a warp gets you this far out: don't drag him back across the field.
    g.setQuest("leftTown", 1);
    return;
  }
  live.townBack = { t: 0, x: o.bx, z: o.bz };
  live.speed = 0;
  live.hint = blockLine(g.heroName, g);
}
