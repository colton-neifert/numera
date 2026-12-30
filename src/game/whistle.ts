/**
 * Run 396 WHISTLE: Mossbeard's firefly whistle. One short call (use it from the backpack) does two things:
 * the fireflies gather round you and light the dark (as a lantern would in a dark dungeon, so the dark halls near
 * the end of the game can be finished with the whistle alone), and Bramble the horse hears it and comes.
 */
import { useGame } from "./store";
import { live } from "./world3d/live";
import { kneeLive } from "./world3d/kneeBallLive";
import { sfx } from "./audio";
import { deepForHorse, trotInStart } from "./world3d/horseCall";
import { startHorseCine } from "./world3d/shortCine";

export const WHISTLE_QUEST = "whistle";
export const WHISTLE_GLOW_S = 90;

/** Run 397: saves from before Run 396 learned Mossbeard's firefly lesson (mossFireflies) without the whistle key, so
 * the lesson counts as owning the whistle too (old saves and slot loads need no migration). */
export function ownsWhistle(quests: Record<string, number> | null | undefined): boolean {
  const q = quests ?? {};
  return q[WHISTLE_QUEST] === 1 || q.mossFireflies === 1;
}

export function hasWhistle(): boolean {
  return ownsWhistle(useGame.getState().quests);
}

/** True while the called fireflies are still with the hero. */
export function firefliesCalled(): boolean {
  return live.playT < live.fireflyUntil;
}

export function blowWhistle(): string {
  if (kneeLive.playing) return live.hint;
  const g = useGame.getState();
  if (!hasWhistle()) return "You have no whistle yet.";
  sfx.ok();
  live.fireflyUntil = live.playT + WHISTLE_GLOW_S;
  let msg = "Fireflies came.";
  if (g.hasHorse && !live.mounted && !live.house && !live.cave && !live.dungeon && g.currentWorld === "meadow") {
    const dx = live.horseX == null ? 99 : live.x - live.horseX;
    const dz = live.horseZ == null ? 99 : live.z - live.horseZ;
    const d = Math.hypot(dx, dz);
    if (d < 16) {
      // Close by: she trots in from out ahead of you (Run 396), on ground she can stand on (Run 397).
      const ax = live.x - Math.sin(live.yaw) * 28;
      const az = live.z - Math.cos(live.yaw) * 28;
      const at = deepForHorse(ax, az) ? trotInStart(ax, az, live.x, live.z) ?? { x: ax, z: az } : { x: ax, z: az };
      live.horseX = at.x;
      live.horseZ = at.z;
    } else if (live.horseX != null && live.horseZ != null) {
      // Run 397 HORSE_TROT_IN: far away she covers the distance off-screen and the trot-in starts ~30 m out.
      const at = trotInStart(live.horseX, live.horseZ, live.x, live.z);
      if (at) {
        live.horseX = at.x;
        live.horseZ = at.z;
        live.horseLeft = null;
      }
    }
    live.horseCall = true;
    live.horseYaw = Math.atan2(-(live.x - (live.horseX ?? live.x)), -(live.z - (live.horseZ ?? live.z)));
    sfx.neigh();
    startHorseCine();
    msg = "Fireflies came. Bramble heard you.";
  }
  live.hint = msg;
  return msg;
}
