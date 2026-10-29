// Brief 20 phase 3: the friendly blocker at the edge of Oakstead. Without a sword AND a shield, walking (or swimming)
// out past TOWN_EXIT_R turns the hero round and walks him a few steps back in, with Ash calling after him. It is not
// a wall: there is nothing to bump into, the game just takes the stick for a moment, the way OoT's Kokiri boy does.
import { useGame } from "../store";
import { blockLine, mayLeaveTown, TOWN, TOWN_EXIT_R, TOWN_FAR_R, townD } from "../townKit";
import { heightAt } from "./field";
import { live } from "./live";

let loadChecked = false;
/** Call when the meadow Player mounts, so an old save resuming outside town is checked once. */
export function resetTownEdge() {
  loadChecked = false;
}

/** Called every frame on the meadow once the spawn has placed the hero. */
export function watchTownEdge(dt: number, freeze: boolean) {
  const g = useGame.getState();
  const d = townD(live.x, live.z);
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
    if (d > TOWN_EXIT_R - 2 && !mayLeaveTown(g)) g.setQuest("leftTown", 1);
    return;
  }
  // Realms (the woods pockets, Sled Hill...) and grottos sit far off the map: being there is not "out of town".
  if (freeze || live.house || live.mounted || live.realm !== "surface" || live.grottoIdx >= 0) return;
  if (d <= TOWN_EXIT_R) return;
  if (mayLeaveTown(g)) {
    if ((g.quests?.leftTown ?? 0) < 1) g.setQuest("leftTown", 1);
    return;
  }
  if (d > TOWN_FAR_R) {
    // Only a warp gets you this far out: don't drag him back across the field.
    g.setQuest("leftTown", 1);
    return;
  }
  const back = TOWN_EXIT_R - 4.5;
  const ux = (live.x - TOWN.x) / d;
  const uz = (live.z - TOWN.z) / d;
  live.townBack = { t: 0, x: TOWN.x + ux * back, z: TOWN.z + uz * back };
  live.speed = 0;
  live.hint = blockLine(g.heroName, g);
}
